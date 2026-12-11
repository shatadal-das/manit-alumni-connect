package models

import (
	"time"

	"github.com/google/uuid"
)

type User struct {
	ID           uuid.UUID `json:"id"`
	Email        string    `json:"email"`
	PasswordHash string    `json:"-"`
	Name         string    `json:"name"`
	AvatarURL    *string   `json:"avatarUrl"`
	Bio          *string   `json:"bio"`
	IsAnonymous  bool      `json:"isAnonymous"`
	PassoutYear  int       `json:"passoutYear"`
	Degree       string    `json:"degree"`
	CreatedAt    time.Time `json:"createdAt"`
}
