package utils_test

import (
	"testing"
	"time"

	"github.com/google/uuid"
	"manit-connect/internal/utils"
)

func TestJWTRoundTrip(t *testing.T) {
	uid := uuid.New()
	secret := "test-secret"

	tok, err := utils.GenerateToken(uid, "user@manit.ac.in", secret, time.Hour)
	if err != nil {
		t.Fatalf("GenerateToken error: %v", err)
	}

	claims, err := utils.ParseToken(tok, secret)
	if err != nil {
		t.Fatalf("ParseToken error: %v", err)
	}
	if claims.UserID != uid || claims.Email != "user@manit.ac.in" {
		t.Fatalf("unexpected claims: %+v", claims)
	}

	if _, err := utils.ParseToken(tok, "wrong-secret"); err == nil {
		t.Fatal("expected error for wrong secret")
	}
}

func TestPasswordHashCheck(t *testing.T) {
	hash, err := utils.HashPassword("secret123")
	if err != nil {
		t.Fatalf("HashPassword error: %v", err)
	}
	if err := utils.CheckPassword(hash, "secret123"); err != nil {
		t.Fatalf("CheckPassword failed: %v", err)
	}
	if err := utils.CheckPassword(hash, "wrong"); err == nil {
		t.Fatal("expected mismatch error")
	}
}
