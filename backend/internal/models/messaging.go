package models

import (
	"time"

	"github.com/google/uuid"
)

type PlaygroundMessage struct {
	ID        uuid.UUID  `json:"id"`
	SenderID  uuid.UUID  `json:"senderId"`
	Content   string     `json:"content"`
	ReplyToID *uuid.UUID `json:"replyToId"`
	DeletedAt *time.Time `json:"deletedAt,omitempty"`
	CreatedAt time.Time  `json:"createdAt"`
}

type DMRequest struct {
	ID         uuid.UUID `json:"id"`
	SenderID   uuid.UUID `json:"senderId"`
	ReceiverID uuid.UUID `json:"receiverId"`
	Status     string    `json:"status"`
	CreatedAt  time.Time `json:"createdAt"`
}

type DMMessage struct {
	ID        uuid.UUID  `json:"id"`
	RequestID uuid.UUID  `json:"requestId"`
	SenderID  uuid.UUID  `json:"senderId"`
	Content   string     `json:"content"`
	DeletedAt *time.Time `json:"deletedAt,omitempty"`
	CreatedAt time.Time  `json:"createdAt"`
}
