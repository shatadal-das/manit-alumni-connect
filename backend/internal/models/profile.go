package models

import (
	"time"

	"github.com/google/uuid"
)

type Education struct {
	ID          uuid.UUID `json:"id"`
	UserID      uuid.UUID `json:"userId"`
	Institution string    `json:"institution"`
	Degree      string    `json:"degree"`
	Field       *string   `json:"field"`
	StartYear   int       `json:"startYear"`
	EndYear     *int      `json:"endYear"`
}

type WorkExperience struct {
	ID        uuid.UUID  `json:"id"`
	UserID    uuid.UUID  `json:"userId"`
	Company   string     `json:"company"`
	Role      string     `json:"role"`
	StartDate time.Time  `json:"startDate"`
	EndDate   *time.Time `json:"endDate"`
	IsCurrent bool       `json:"isCurrent"`
}

type SocialLinks struct {
	UserID   uuid.UUID `json:"userId"`
	LeetCode *string   `json:"leetcode"`
	LinkedIn *string   `json:"linkedin"`
	GitHub   *string   `json:"github"`
	XHandle  *string   `json:"xHandle"`
}
