package serializers_test

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/google/uuid"
	"manit-connect/internal/models"
	"manit-connect/internal/serializers"
)

func TestSerializePublicProfile_AnonymousMasking(t *testing.T) {
	uid := uuid.New()
	avatar := "https://example.com/avatar.png"
	bio := "MCA grad"
	gh := "alice-gh"
	company := "Acme Corp"

	user := models.User{
		ID:          uid,
		Email:       "alice@manit.ac.in",
		Name:        "Alice",
		AvatarURL:   &avatar,
		Bio:         &bio,
		IsAnonymous: true,
		PassoutYear: 2024,
		Degree:      "MANIT MCA",
		CreatedAt:   time.Now(),
	}
	edu := []models.Education{{ID: uuid.New(), UserID: uid, Institution: "MANIT Bhopal", Degree: "MCA", StartYear: 2021}}
	work := []models.WorkExperience{{ID: uuid.New(), UserID: uid, Company: company, Role: "SWE", StartDate: time.Now(), IsCurrent: true}}
	social := &models.SocialLinks{UserID: uid, GitHub: &gh}

	pub := serializers.SerializePublicProfile(user, edu, work, social)
	if pub.Name != serializers.AnonymousDisplayName {
		t.Fatalf("expected %q, got %q", serializers.AnonymousDisplayName, pub.Name)
	}
	if pub.Email != nil || pub.AvatarURL != nil || pub.SocialLinks != nil {
		t.Fatalf("expected email, avatarUrl, socialLinks nil")
	}
	if pub.PassoutYear != nil || pub.Degree != nil {
		t.Fatalf("expected passoutYear and degree hidden for anonymous user, got %v %v", pub.PassoutYear, pub.Degree)
	}
	if len(pub.Education) != 0 || len(pub.WorkExperience) != 0 {
		t.Fatalf("expected empty education/workExperience")
	}

	raw, err := json.Marshal(pub)
	if err != nil {
		t.Fatalf("json marshal: %v", err)
	}
	var decoded map[string]any
	if err := json.Unmarshal(raw, &decoded); err != nil {
		t.Fatalf("json unmarshal: %v", err)
	}
	for _, hiddenKey := range []string{"email", "passoutYear", "degree"} {
		if _, exists := decoded[hiddenKey]; exists {
			t.Fatalf("%s key must be omitted for anonymous user", hiddenKey)
		}
	}

	author := serializers.SerializePublicAuthorWithCompany(user, &company)
	if author.Name != serializers.AnonymousDisplayName || author.AvatarURL != nil || author.PassoutYear != nil || author.Degree != nil || author.CurrentCompany != nil {
		t.Fatalf("unexpected anonymous author masking: %+v", author)
	}
}

func TestSerializePublicProfile_Visible(t *testing.T) {
	uid := uuid.New()
	avatar := "https://example.com/avatar.png"
	gh := "bob-gh"
	company := "Beta Inc"
	user := models.User{
		ID:          uid,
		Email:       "bob@manit.ac.in",
		Name:        "Bob",
		AvatarURL:   &avatar,
		IsAnonymous: false,
		PassoutYear: 2023,
		Degree:      "MANIT MCA",
	}
	edu := []models.Education{{ID: uuid.New(), UserID: uid, Institution: "MANIT Bhopal", Degree: "MCA", StartYear: 2020}}
	work := []models.WorkExperience{{ID: uuid.New(), UserID: uid, Company: company, Role: "SDE", StartDate: time.Now(), IsCurrent: true}}
	social := &models.SocialLinks{UserID: uid, GitHub: &gh}

	pub := serializers.SerializePublicProfile(user, edu, work, social)
	if pub.Name != "Bob" || pub.Email == nil || *pub.Email != "bob@manit.ac.in" {
		t.Fatalf("expected visible name/email, got %+v", pub)
	}
	if pub.PassoutYear == nil || *pub.PassoutYear != 2023 || pub.Degree == nil || *pub.Degree != "MANIT MCA" {
		t.Fatalf("expected visible batch, got %+v", pub)
	}

	author := serializers.SerializePublicAuthorWithCompany(user, &company)
	if author.CurrentCompany == nil || *author.CurrentCompany != company {
		t.Fatalf("expected currentCompany %q, got %+v", company, author.CurrentCompany)
	}
}
