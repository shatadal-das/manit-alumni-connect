package middleware_test

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/google/uuid"
	"manit-connect/internal/middleware"
	"manit-connect/internal/utils"
)

func TestCORS(t *testing.T) {
	h := middleware.CORS("http://localhost:5173")(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	}))

	req := httptest.NewRequest(http.MethodOptions, "/api/auth/login", nil)
	req.Header.Set("Origin", "http://localhost:5173")
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)

	if rec.Code != http.StatusNoContent {
		t.Fatalf("expected 204, got %d", rec.Code)
	}
	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "http://localhost:5173" {
		t.Fatalf("unexpected allow-origin: %q", got)
	}
	if got := rec.Header().Get("Access-Control-Allow-Credentials"); got != "true" {
		t.Fatalf("unexpected allow-credentials: %q", got)
	}
}

func TestRequireAuthHeaderAndCookie(t *testing.T) {
	secret := "test-secret"
	uid := uuid.New()
	tok, err := utils.GenerateToken(uid, "a@b.com", secret, time.Hour)
	if err != nil {
		t.Fatalf("GenerateToken: %v", err)
	}

	h := middleware.RequireAuth(secret)(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got, ok := middleware.UserIDFromContext(r.Context())
		if !ok || got != uid {
			t.Fatalf("unexpected userID in context: %v %v", got, ok)
		}
		w.WriteHeader(http.StatusOK)
	}))

	// Missing token -> 401
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/api/auth/me", nil))
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401, got %d", rec.Code)
	}

	// Bearer token -> 200
	reqBearer := httptest.NewRequest(http.MethodGet, "/api/auth/me", nil)
	reqBearer.Header.Set("Authorization", "Bearer "+tok)
	recBearer := httptest.NewRecorder()
	h.ServeHTTP(recBearer, reqBearer)
	if recBearer.Code != http.StatusOK {
		t.Fatalf("expected 200 for bearer, got %d", recBearer.Code)
	}

	// Cookie token -> 200
	reqCookie := httptest.NewRequest(http.MethodGet, "/api/auth/me", nil)
	reqCookie.AddCookie(&http.Cookie{Name: "token", Value: tok})
	recCookie := httptest.NewRecorder()
	h.ServeHTTP(recCookie, reqCookie)
	if recCookie.Code != http.StatusOK {
		t.Fatalf("expected 200 for cookie, got %d", recCookie.Code)
	}
}
