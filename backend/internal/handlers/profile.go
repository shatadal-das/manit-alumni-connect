package handlers

import (
	"bytes"
	"errors"
	"io"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"manit-connect/internal/middleware"
	"manit-connect/internal/services"
	"manit-connect/internal/utils"
)

const maxAvatarSize = 5 << 20

type ProfileHandler struct {
	profiles *services.ProfileService
	s3       *services.S3Service
}

func NewProfileHandler(profiles *services.ProfileService, s3 *services.S3Service) *ProfileHandler {
	return &ProfileHandler{profiles: profiles, s3: s3}
}

type workExperienceReq struct {
	Company   string  `json:"company"`
	Role      string  `json:"role"`
	StartDate string  `json:"startDate"`
	EndDate   *string `json:"endDate"`
	IsCurrent bool    `json:"isCurrent"`
}

type updateProfileReq struct {
	Name           string                    `json:"name"`
	Bio            *string                   `json:"bio"`
	IsAnonymous    bool                      `json:"isAnonymous"`
	PassoutYear    int                       `json:"passoutYear"`
	Education      []services.EducationInput `json:"education"`
	WorkExperience []workExperienceReq       `json:"workExperience"`
	SocialLinks    *services.SocialLinksInput `json:"socialLinks"`
}

type presignAvatarReq struct {
	ContentType string `json:"contentType"`
}

func (h *ProfileHandler) GetByID(w http.ResponseWriter, r *http.Request) {
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		utils.WriteError(w, http.StatusBadRequest, "invalid profile id")
		return
	}

	profile, err := h.profiles.GetPublicProfile(r.Context(), id)
	if err != nil {
		if errors.Is(err, services.ErrNotFound) {
			utils.WriteError(w, http.StatusNotFound, "profile not found")
			return
		}
		utils.WriteError(w, http.StatusInternalServerError, "failed to load profile")
		return
	}

	utils.WriteJSON(w, http.StatusOK, profile)
}

func (h *ProfileHandler) Update(w http.ResponseWriter, r *http.Request) {
	userID, ok := middleware.UserIDFromContext(r.Context())
	if !ok {
		utils.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	var req updateProfileReq
	if err := utils.DecodeJSON(w, r, &req); err != nil {
		utils.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	name := strings.TrimSpace(req.Name)
	if name == "" {
		utils.WriteError(w, http.StatusBadRequest, "name is required")
		return
	}
	if req.PassoutYear < 1960 || req.PassoutYear > 2100 {
		utils.WriteError(w, http.StatusBadRequest, "valid passoutYear is required")
		return
	}

	workInputs, errMsg := parseWorkExperience(req.WorkExperience)
	if errMsg != "" {
		utils.WriteError(w, http.StatusBadRequest, errMsg)
		return
	}

	for _, e := range req.Education {
		if strings.TrimSpace(e.Institution) == "" || strings.TrimSpace(e.Degree) == "" || e.StartYear < 1950 {
			utils.WriteError(w, http.StatusBadRequest, "invalid education entry")
			return
		}
	}

	updated, err := h.profiles.UpdateProfile(r.Context(), userID, services.UpdateProfileInput{
		Name:           name,
		Bio:            req.Bio,
		IsAnonymous:    req.IsAnonymous,
		PassoutYear:    req.PassoutYear,
		Education:      req.Education,
		WorkExperience: workInputs,
		SocialLinks:    req.SocialLinks,
	})
	if err != nil {
		if errors.Is(err, services.ErrNotFound) {
			utils.WriteError(w, http.StatusNotFound, "user not found")
			return
		}
		utils.WriteError(w, http.StatusInternalServerError, "failed to update profile")
		return
	}

	utils.WriteJSON(w, http.StatusOK, updated)
}

func (h *ProfileHandler) UploadAvatar(w http.ResponseWriter, r *http.Request) {
	userID, ok := middleware.UserIDFromContext(r.Context())
	if !ok {
		utils.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}
	if h.s3 == nil {
		utils.WriteError(w, http.StatusServiceUnavailable, "s3 storage is not configured")
		return
	}

	if strings.HasPrefix(r.Header.Get("Content-Type"), "multipart/form-data") {
		h.handleMultipartAvatar(w, r, userID)
		return
	}

	var req presignAvatarReq
	if err := utils.DecodeJSON(w, r, &req); err != nil {
		utils.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	presigned, err := h.s3.PresignAvatarUpload(r.Context(), userID, req.ContentType)
	if err != nil {
		utils.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	if err := h.profiles.UpdateAvatarURL(r.Context(), userID, presigned.AvatarURL); err != nil {
		utils.WriteError(w, http.StatusInternalServerError, "failed to update avatar url")
		return
	}

	utils.WriteJSON(w, http.StatusOK, presigned)
}

func (h *ProfileHandler) ListAlumni(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	page, _ := strconv.Atoi(q.Get("page"))
	limit, _ := strconv.Atoi(q.Get("limit"))
	year, _ := strconv.Atoi(q.Get("year"))

	result, err := h.profiles.ListAlumni(r.Context(), services.AlumniFilter{
		Page:   page,
		Limit:  limit,
		Year:   year,
		Search: q.Get("search"),
	})
	if err != nil {
		utils.WriteError(w, http.StatusInternalServerError, "failed to list alumni")
		return
	}

	utils.WriteJSON(w, http.StatusOK, result)
}

func (h *ProfileHandler) handleMultipartAvatar(w http.ResponseWriter, r *http.Request, userID uuid.UUID) {
	r.Body = http.MaxBytesReader(w, r.Body, maxAvatarSize)
	if err := r.ParseMultipartForm(maxAvatarSize); err != nil {
		utils.WriteError(w, http.StatusBadRequest, "file too large or invalid multipart form")
		return
	}

	file, _, err := r.FormFile("avatar")
	if err != nil {
		file, _, err = r.FormFile("file")
		if err != nil {
			utils.WriteError(w, http.StatusBadRequest, "avatar file is required")
			return
		}
	}
	defer file.Close()

	data, err := io.ReadAll(io.LimitReader(file, maxAvatarSize+1))
	if err != nil || len(data) > maxAvatarSize || len(data) == 0 {
		utils.WriteError(w, http.StatusBadRequest, "invalid avatar file size")
		return
	}

	contentType := http.DetectContentType(data)
	avatarURL, err := h.s3.UploadAvatar(r.Context(), userID, contentType, bytes.NewReader(data), int64(len(data)))
	if err != nil {
		utils.WriteError(w, http.StatusBadRequest, err.Error())
		return
	}

	if err := h.profiles.UpdateAvatarURL(r.Context(), userID, avatarURL); err != nil {
		utils.WriteError(w, http.StatusInternalServerError, "failed to update avatar url")
		return
	}

	utils.WriteJSON(w, http.StatusOK, map[string]string{"avatarUrl": avatarURL})
}

func parseWorkExperience(items []workExperienceReq) ([]services.WorkExperienceInput, string) {
	if items == nil {
		return nil, ""
	}
	out := make([]services.WorkExperienceInput, 0, len(items))
	for _, item := range items {
		if strings.TrimSpace(item.Company) == "" || strings.TrimSpace(item.Role) == "" {
			return nil, "work experience company and role are required"
		}
		start, err := parseDate(item.StartDate)
		if err != nil {
			return nil, "invalid work experience startDate"
		}
		var end *time.Time
		if item.EndDate != nil && strings.TrimSpace(*item.EndDate) != "" {
			parsed, err := parseDate(*item.EndDate)
			if err != nil {
				return nil, "invalid work experience endDate"
			}
			end = &parsed
		}
		out = append(out, services.WorkExperienceInput{
			Company:   strings.TrimSpace(item.Company),
			Role:      strings.TrimSpace(item.Role),
			StartDate: start,
			EndDate:   end,
			IsCurrent: item.IsCurrent,
		})
	}
	return out, ""
}

func parseDate(s string) (time.Time, error) {
	s = strings.TrimSpace(s)
	if t, err := time.Parse("2006-01-02", s); err == nil {
		return t, nil
	}
	return time.Parse(time.RFC3339, s)
}
