package serializers

import (
	"time"

	"github.com/google/uuid"
	"manit-connect/internal/models"
)

const AnonymousDisplayName = "Anonymous Alumni"

type PublicProfile struct {
	ID             uuid.UUID               `json:"id"`
	Name           string                  `json:"name"`
	Email          *string                 `json:"email,omitempty"`
	AvatarURL      *string                 `json:"avatarUrl"`
	Bio            *string                 `json:"bio"`
	IsAnonymous    bool                    `json:"isAnonymous"`
	PassoutYear    *int                    `json:"passoutYear,omitempty"`
	Degree         *string                 `json:"degree,omitempty"`
	CreatedAt      time.Time               `json:"createdAt"`
	Education      []models.Education      `json:"education"`
	WorkExperience []models.WorkExperience `json:"workExperience"`
	SocialLinks    *models.SocialLinks     `json:"socialLinks"`
}

type PublicAuthor struct {
	ID             uuid.UUID `json:"id"`
	Name           string    `json:"name"`
	AvatarURL      *string   `json:"avatarUrl"`
	IsAnonymous    bool      `json:"isAnonymous"`
	PassoutYear    *int      `json:"passoutYear,omitempty"`
	Degree         *string   `json:"degree,omitempty"`
	CurrentCompany *string   `json:"currentCompany,omitempty"`
}

type FullProfile struct {
	User           models.User             `json:"user"`
	Education      []models.Education      `json:"education"`
	WorkExperience []models.WorkExperience `json:"workExperience"`
	SocialLinks    *models.SocialLinks     `json:"socialLinks"`
}

func SerializePublicProfile(
	u models.User,
	edu []models.Education,
	work []models.WorkExperience,
	social *models.SocialLinks,
) PublicProfile {
	if u.IsAnonymous {
		return PublicProfile{
			ID:             u.ID,
			Name:           AnonymousDisplayName,
			Email:          nil,
			AvatarURL:      nil,
			Bio:            u.Bio,
			IsAnonymous:    true,
			PassoutYear:    nil,
			Degree:         nil,
			CreatedAt:      u.CreatedAt,
			Education:      []models.Education{},
			WorkExperience: []models.WorkExperience{},
			SocialLinks:    nil,
		}
	}

	if edu == nil {
		edu = []models.Education{}
	}
	if work == nil {
		work = []models.WorkExperience{}
	}

	email := u.Email
	year := u.PassoutYear
	degree := u.Degree
	return PublicProfile{
		ID:             u.ID,
		Name:           u.Name,
		Email:          &email,
		AvatarURL:      u.AvatarURL,
		Bio:            u.Bio,
		IsAnonymous:    false,
		PassoutYear:    &year,
		Degree:         &degree,
		CreatedAt:      u.CreatedAt,
		Education:      edu,
		WorkExperience: work,
		SocialLinks:    social,
	}
}

func SerializePublicAuthor(u models.User) PublicAuthor {
	return SerializePublicAuthorWithCompany(u, nil)
}

func SerializePublicAuthorWithCompany(u models.User, currentCompany *string) PublicAuthor {
	if u.IsAnonymous {
		return PublicAuthor{
			ID:             u.ID,
			Name:           AnonymousDisplayName,
			AvatarURL:      nil,
			IsAnonymous:    true,
			PassoutYear:    nil,
			Degree:         nil,
			CurrentCompany: nil,
		}
	}

	year := u.PassoutYear
	degree := u.Degree
	return PublicAuthor{
		ID:             u.ID,
		Name:           u.Name,
		AvatarURL:      u.AvatarURL,
		IsAnonymous:    false,
		PassoutYear:    &year,
		Degree:         &degree,
		CurrentCompany: currentCompany,
	}
}
