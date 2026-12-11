package handlers

import (
	"errors"
	"net/http"
	"net/mail"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
	"manit-connect/internal/middleware"
	"manit-connect/internal/models"
	"manit-connect/internal/services"
	"manit-connect/internal/utils"
)

const (
	authCookieName = "token"
	tokenTTL       = 7 * 24 * time.Hour
	defaultDegree  = "MANIT MCA"
)

type AuthHandler struct {
	pool      *pgxpool.Pool
	profiles  *services.ProfileService
	jwtSecret string
	isProd    bool
}

func NewAuthHandler(pool *pgxpool.Pool, profiles *services.ProfileService, jwtSecret string, isProd bool) *AuthHandler {
	return &AuthHandler{
		pool:      pool,
		profiles:  profiles,
		jwtSecret: jwtSecret,
		isProd:    isProd,
	}
}

type registerRequest struct {
	Email       string `json:"email"`
	Password    string `json:"password"`
	Name        string `json:"name"`
	PassoutYear int    `json:"passoutYear"`
	Degree      string `json:"degree"`
}

type loginRequest struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

type authResponse struct {
	Token string      `json:"token"`
	User  models.User `json:"user"`
}

func (h *AuthHandler) Register(w http.ResponseWriter, r *http.Request) {
	var req registerRequest
	if err := utils.DecodeJSON(w, r, &req); err != nil {
		utils.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	name := strings.TrimSpace(req.Name)
	degree := strings.TrimSpace(req.Degree)
	if degree == "" {
		degree = defaultDegree
	}

	if errMsg := validateRegister(email, req.Password, name, req.PassoutYear); errMsg != "" {
		utils.WriteError(w, http.StatusBadRequest, errMsg)
		return
	}

	hash, err := utils.HashPassword(req.Password)
	if err != nil {
		utils.WriteError(w, http.StatusInternalServerError, "failed to process password")
		return
	}

	row := h.pool.QueryRow(r.Context(), `
		INSERT INTO users (email, password_hash, name, passout_year, degree)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id, email, password_hash, name, avatar_url, bio, is_anonymous, passout_year, degree, created_at
	`, email, hash, name, req.PassoutYear, degree)

	user, err := scanUser(row)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			utils.WriteError(w, http.StatusConflict, "email already registered")
			return
		}
		utils.WriteError(w, http.StatusInternalServerError, "failed to create user")
		return
	}

	h.respondWithToken(w, http.StatusCreated, user)
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var req loginRequest
	if err := utils.DecodeJSON(w, r, &req); err != nil {
		utils.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	if email == "" || req.Password == "" {
		utils.WriteError(w, http.StatusBadRequest, "email and password are required")
		return
	}

	row := h.pool.QueryRow(r.Context(), `
		SELECT id, email, password_hash, name, avatar_url, bio, is_anonymous, passout_year, degree, created_at
		FROM users
		WHERE email = $1
	`, email)

	user, err := scanUser(row)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			utils.WriteError(w, http.StatusUnauthorized, "invalid credentials")
			return
		}
		utils.WriteError(w, http.StatusInternalServerError, "failed to query user")
		return
	}

	if err := utils.CheckPassword(user.PasswordHash, req.Password); err != nil {
		utils.WriteError(w, http.StatusUnauthorized, "invalid credentials")
		return
	}

	h.respondWithToken(w, http.StatusOK, user)
}

func (h *AuthHandler) Logout(w http.ResponseWriter, r *http.Request) {
	http.SetCookie(w, &http.Cookie{
		Name:     authCookieName,
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		Secure:   h.isProd,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   -1,
		Expires:  time.Unix(0, 0),
	})
	utils.WriteJSON(w, http.StatusOK, map[string]string{"message": "logged out"})
}

func (h *AuthHandler) Me(w http.ResponseWriter, r *http.Request) {
	userID, ok := middleware.UserIDFromContext(r.Context())
	if !ok {
		utils.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	profile, err := h.profiles.GetFullProfile(r.Context(), userID)
	if err != nil {
		if errors.Is(err, services.ErrNotFound) {
			utils.WriteError(w, http.StatusNotFound, "user not found")
			return
		}
		utils.WriteError(w, http.StatusInternalServerError, "failed to fetch user")
		return
	}

	utils.WriteJSON(w, http.StatusOK, profile)
}

func (h *AuthHandler) respondWithToken(w http.ResponseWriter, status int, user models.User) {
	token, err := utils.GenerateToken(user.ID, user.Email, h.jwtSecret, tokenTTL)
	if err != nil {
		utils.WriteError(w, http.StatusInternalServerError, "failed to generate token")
		return
	}

	http.SetCookie(w, &http.Cookie{
		Name:     authCookieName,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		Secure:   h.isProd,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   int(tokenTTL.Seconds()),
		Expires:  time.Now().Add(tokenTTL),
	})

	utils.WriteJSON(w, status, authResponse{Token: token, User: user})
}

func scanUser(row pgx.Row) (models.User, error) {
	var u models.User
	err := row.Scan(
		&u.ID,
		&u.Email,
		&u.PasswordHash,
		&u.Name,
		&u.AvatarURL,
		&u.Bio,
		&u.IsAnonymous,
		&u.PassoutYear,
		&u.Degree,
		&u.CreatedAt,
	)
	return u, err
}

func validateRegister(email, password, name string, passoutYear int) string {
	addr, err := mail.ParseAddress(email)
	if err != nil || addr.Address != email {
		return "valid email is required"
	}
	if len(password) < 6 {
		return "password must be at least 6 characters"
	}
	if name == "" {
		return "name is required"
	}
	if passoutYear < 1960 || passoutYear > 2100 {
		return "valid passoutYear is required"
	}
	return ""
}
