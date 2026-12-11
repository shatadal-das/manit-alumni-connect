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
	edu := []models.Education{{ID: uuid.New(), UserID: uid, Institution: "MANIT", Degree: "MCA", StartYear: 2021}}
	work := []models.WorkExperience{{ID: uuid.New(), UserID: uid, Company: "Acme", Role: "SWE", StartDate: time.Now()}}
	social := &models.SocialLinks{UserID: uid, GitHub: &gh}

	pub := serializers.SerializePublicProfile(user, edu, work, social)
	if pub.Name != serializers.AnonymousDisplayName {
		t.Fatalf("expected %q, got %q", serializers.AnonymousDisplayName, pub.Name)
	}
	if pub.Email != nil {
		t.Fatalf("expected email nil, got %v", *pub.Email)
	}
	if pub.AvatarURL != nil {
		t.Fatalf("expected avatarUrl nil, got %v", *pub.AvatarURL)
	}
	if pub.SocialLinks != nil {
		t.Fatalf("expected socialLinks nil, got %+v", pub.SocialLinks)
	}
	if len(pub.Education) != 0 || len(pub.WorkExperience) != 0 {
		t.Fatalf("expected empty education/workExperience")
	}
	if pub.Degree != "MANIT MCA" || pub.PassoutYear != 2024 {
		t.Fatalf("expected degree & passoutYear preserved, got %s %d", pub.Degree, pub.PassoutYear)
	}

	raw, err := json.Marshal(pub)
	if err != nil {
		t.Fatalf("json marshal: %v", err)
	}
	var decoded map[string]any
	if err := json.Unmarshal(raw, &decoded); err != nil {
		t.Fatalf("json unmarshal: %v", err)
	}
	if _, exists := decoded["email"]; exists {
		t.Fatal("email key must be omitted for anonymous user")
	}

	author := serializers.SerializePublicAuthor(user)
	if author.Name != serializers.AnonymousDisplayName || author.AvatarURL != nil {
		t.Fatalf("unexpected author masking: %+v", author)
	}
	if author.Degree != "MANIT MCA" || author.PassoutYear != 2024 {
		t.Fatalf("author degree/passoutYear must remain visible: %+v", author)
	}
}

func TestSerializePublicProfile_Visible(t *testing.T) {
	uid := uuid.New()
	avatar := "https://example.com/avatar.png"
	gh := "bob-gh"
	user := models.User{
		ID:          uid,
		Email:       "bob@manit.ac.in",
		Name:        "Bob",
		AvatarURL:   &avatar,
		IsAnonymous: false,
		PassoutYear: 2023,
		Degree:      "MANIT MCA",
	}
	edu := []models.Education{{ID: uuid.New(), UserID: uid, Institution: "MANIT", Degree: "MCA", StartYear: 2020}}
	work := []models.WorkExperience{{ID: uuid.New(), UserID: uid, Company: "Beta", Role: "SDE", StartDate: time.Now()}}
	social := &models.SocialLinks{UserID: uid, GitHub: &gh}

	pub := serializers.SerializePublicProfile(user, edu, work, social)
	if pub.Name != "Bob" || pub.Email == nil || *pub.Email != "bob@manit.ac.in" {
		t.Fatalf("expected visible name/email, got %+v", pub)
	}
	if pub.AvatarURL == nil || *pub.AvatarURL != avatar || pub.SocialLinks == nil {
		t.Fatalf("expected avatarUrl and socialLinks visible")
	}
	if len(pub.Education) != 1 || len(pub.WorkExperience) != 1 {
		t.Fatalf("expected education and workExperience preserved")
	}
}
