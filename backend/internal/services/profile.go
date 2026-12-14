package services

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"manit-connect/internal/models"
	"manit-connect/internal/serializers"
)

var ErrNotFound = errors.New("not found")

type ProfileService struct {
	pool *pgxpool.Pool
}

func NewProfileService(pool *pgxpool.Pool) *ProfileService {
	return &ProfileService{pool: pool}
}

type EducationInput struct {
	Institution string  `json:"institution"`
	Degree      string  `json:"degree"`
	Field       *string `json:"field"`
	StartYear   int     `json:"startYear"`
	EndYear     *int    `json:"endYear"`
}

type WorkExperienceInput struct {
	Company   string     `json:"company"`
	Role      string     `json:"role"`
	StartDate time.Time  `json:"startDate"`
	EndDate   *time.Time `json:"endDate"`
	IsCurrent bool       `json:"isCurrent"`
}

type SocialLinksInput struct {
	LeetCode *string `json:"leetcode"`
	LinkedIn *string `json:"linkedin"`
	GitHub   *string `json:"github"`
	XHandle  *string `json:"xHandle"`
}

type UpdateProfileInput struct {
	Name           string                `json:"name"`
	Bio            *string               `json:"bio"`
	IsAnonymous    bool                  `json:"isAnonymous"`
	PassoutYear    int                   `json:"passoutYear"`
	Education      []EducationInput      `json:"education"`
	WorkExperience []WorkExperienceInput `json:"workExperience"`
	SocialLinks    *SocialLinksInput     `json:"socialLinks"`
}

type AlumniFilter struct {
	Page   int
	Limit  int
	Year   int
	Search string
}

type AlumniPage struct {
	Alumni     []serializers.PublicProfile `json:"alumni"`
	Page       int                         `json:"page"`
	Limit      int                         `json:"limit"`
	Total      int                         `json:"total"`
	TotalPages int                         `json:"totalPages"`
}

func (s *ProfileService) GetFullProfile(ctx context.Context, userID uuid.UUID) (*serializers.FullProfile, error) {
	u, err := s.getUserByID(ctx, userID)
	if err != nil {
		return nil, err
	}

	edu, err := s.getEducation(ctx, []uuid.UUID{userID})
	if err != nil {
		return nil, err
	}
	work, err := s.getWorkExperience(ctx, []uuid.UUID{userID})
	if err != nil {
		return nil, err
	}
	social, err := s.getSocialLinks(ctx, []uuid.UUID{userID})
	if err != nil {
		return nil, err
	}

	eduList := edu[userID]
	if eduList == nil {
		eduList = []models.Education{}
	}
	workList := work[userID]
	if workList == nil {
		workList = []models.WorkExperience{}
	}

	return &serializers.FullProfile{
		User:           u,
		Education:      eduList,
		WorkExperience: workList,
		SocialLinks:    social[userID],
	}, nil
}

func (s *ProfileService) GetPublicProfile(ctx context.Context, userID uuid.UUID) (*serializers.PublicProfile, error) {
	u, err := s.getUserByID(ctx, userID)
	if err != nil {
		return nil, err
	}

	if u.IsAnonymous {
		pub := serializers.SerializePublicProfile(u, nil, nil, nil)
		return &pub, nil
	}

	edu, err := s.getEducation(ctx, []uuid.UUID{userID})
	if err != nil {
		return nil, err
	}
	work, err := s.getWorkExperience(ctx, []uuid.UUID{userID})
	if err != nil {
		return nil, err
	}
	social, err := s.getSocialLinks(ctx, []uuid.UUID{userID})
	if err != nil {
		return nil, err
	}

	pub := serializers.SerializePublicProfile(u, edu[userID], work[userID], social[userID])
	return &pub, nil
}

func (s *ProfileService) UpdateProfile(ctx context.Context, userID uuid.UUID, in UpdateProfileInput) (*serializers.FullProfile, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	tag, err := tx.Exec(ctx, `
		UPDATE users
		SET name = $1, bio = $2, is_anonymous = $3, passout_year = $4
		WHERE id = $5
	`, in.Name, in.Bio, in.IsAnonymous, in.PassoutYear, userID)
	if err != nil {
		return nil, err
	}
	if tag.RowsAffected() == 0 {
		return nil, ErrNotFound
	}

	if _, err := tx.Exec(ctx, `DELETE FROM education WHERE user_id = $1`, userID); err != nil {
		return nil, err
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO education (user_id, institution, degree, field, start_year, end_year)
		VALUES ($1, 'MANIT Bhopal', 'MCA', 'Computer Applications', $2, $3)
	`, userID, in.PassoutYear-3, in.PassoutYear); err != nil {
		return nil, err
	}

	if in.WorkExperience != nil {
		if _, err := tx.Exec(ctx, `DELETE FROM work_experience WHERE user_id = $1`, userID); err != nil {
			return nil, err
		}
		for _, item := range in.WorkExperience {
			if _, err := tx.Exec(ctx, `
				INSERT INTO work_experience (user_id, company, role, start_date, end_date, is_current)
				VALUES ($1, $2, $3, $4, $5, $6)
			`, userID, item.Company, item.Role, item.StartDate, item.EndDate, item.IsCurrent); err != nil {
				return nil, err
			}
		}
	}

	if in.SocialLinks != nil {
		if _, err := tx.Exec(ctx, `
			INSERT INTO social_links (user_id, leetcode, linkedin, github, x_handle)
			VALUES ($1, $2, $3, $4, $5)
			ON CONFLICT (user_id) DO UPDATE SET
				leetcode = EXCLUDED.leetcode,
				linkedin = EXCLUDED.linkedin,
				github = EXCLUDED.github,
				x_handle = EXCLUDED.x_handle
		`, userID, in.SocialLinks.LeetCode, in.SocialLinks.LinkedIn, in.SocialLinks.GitHub, in.SocialLinks.XHandle); err != nil {
			return nil, err
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}

	return s.GetFullProfile(ctx, userID)
}

func (s *ProfileService) UpdateAvatarURL(ctx context.Context, userID uuid.UUID, avatarURL string) error {
	tag, err := s.pool.Exec(ctx, `UPDATE users SET avatar_url = $1 WHERE id = $2`, avatarURL, userID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *ProfileService) ListAlumni(ctx context.Context, f AlumniFilter) (*AlumniPage, error) {
	if f.Page < 1 {
		f.Page = 1
	}
	if f.Limit < 1 {
		f.Limit = 20
	}
	if f.Limit > 100 {
		f.Limit = 100
	}

	var conds []string
	var args []any
	if f.Year > 0 {
		args = append(args, f.Year)
		conds = append(conds, fmt.Sprintf("(u.is_anonymous = FALSE AND u.passout_year = $%d)", len(args)))
	}
	if search := strings.TrimSpace(f.Search); search != "" {
		args = append(args, "%"+search+"%")
		n := len(args)
		// Match across public profile attributes while never leaking anonymous users.
		conds = append(conds, fmt.Sprintf(`(
			u.is_anonymous = FALSE AND (
				u.name ILIKE $%d OR
				COALESCE(u.bio, '') ILIKE $%d OR
				u.degree ILIKE $%d OR
				CAST(u.passout_year AS TEXT) ILIKE $%d OR
				EXISTS (
					SELECT 1 FROM work_experience w
					WHERE w.user_id = u.id AND (w.company ILIKE $%d OR w.role ILIKE $%d)
				) OR
				EXISTS (
					SELECT 1 FROM social_links sl
					WHERE sl.user_id = u.id AND (
						COALESCE(sl.github, '') ILIKE $%d OR
						COALESCE(sl.linkedin, '') ILIKE $%d OR
						COALESCE(sl.leetcode, '') ILIKE $%d OR
						COALESCE(sl.x_handle, '') ILIKE $%d
					)
				)
			)
		)`, n, n, n, n, n, n, n, n, n, n))
	}

	where := ""
	if len(conds) > 0 {
		where = "WHERE " + strings.Join(conds, " AND ")
	}

	var total int
	countSQL := fmt.Sprintf("SELECT COUNT(*) FROM users u %s", where)
	if err := s.pool.QueryRow(ctx, countSQL, args...).Scan(&total); err != nil {
		return nil, err
	}

	offset := (f.Page - 1) * f.Limit
	listArgs := append(args, f.Limit, offset)
	listSQL := fmt.Sprintf(`
		SELECT u.id, u.email, u.password_hash, u.name, u.avatar_url, u.bio, u.is_anonymous, u.passout_year, u.degree, u.created_at
		FROM users u %s
		ORDER BY u.created_at DESC
		LIMIT $%d OFFSET $%d
	`, where, len(args)+1, len(args)+2)

	rows, err := s.pool.Query(ctx, listSQL, listArgs...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var users []models.User
	var publicIDs []uuid.UUID
	for rows.Next() {
		u, err := scanUserRow(rows)
		if err != nil {
			return nil, err
		}
		users = append(users, u)
		if !u.IsAnonymous {
			publicIDs = append(publicIDs, u.ID)
		}
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	eduMap := map[uuid.UUID][]models.Education{}
	workMap := map[uuid.UUID][]models.WorkExperience{}
	socialMap := map[uuid.UUID]*models.SocialLinks{}

	if len(publicIDs) > 0 {
		if eduMap, err = s.getEducation(ctx, publicIDs); err != nil {
			return nil, err
		}
		if workMap, err = s.getWorkExperience(ctx, publicIDs); err != nil {
			return nil, err
		}
		if socialMap, err = s.getSocialLinks(ctx, publicIDs); err != nil {
			return nil, err
		}
	}

	alumni := make([]serializers.PublicProfile, 0, len(users))
	for _, u := range users {
		alumni = append(alumni, serializers.SerializePublicProfile(u, eduMap[u.ID], workMap[u.ID], socialMap[u.ID]))
	}

	totalPages := (total + f.Limit - 1) / f.Limit
	if totalPages == 0 {
		totalPages = 1
	}

	return &AlumniPage{
		Alumni:     alumni,
		Page:       f.Page,
		Limit:      f.Limit,
		Total:      total,
		TotalPages: totalPages,
	}, nil
}

func (s *ProfileService) getUserByID(ctx context.Context, userID uuid.UUID) (models.User, error) {
	row := s.pool.QueryRow(ctx, `
		SELECT id, email, password_hash, name, avatar_url, bio, is_anonymous, passout_year, degree, created_at
		FROM users
		WHERE id = $1
	`, userID)

	u, err := scanUserRow(row)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return models.User{}, ErrNotFound
		}
		return models.User{}, err
	}
	return u, nil
}

func (s *ProfileService) getEducation(ctx context.Context, userIDs []uuid.UUID) (map[uuid.UUID][]models.Education, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, user_id, institution, degree, field, start_year, end_year
		FROM education
		WHERE user_id = ANY($1)
		ORDER BY start_year DESC
	`, userIDs)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	res := make(map[uuid.UUID][]models.Education)
	for rows.Next() {
		var e models.Education
		if err := rows.Scan(&e.ID, &e.UserID, &e.Institution, &e.Degree, &e.Field, &e.StartYear, &e.EndYear); err != nil {
			return nil, err
		}
		res[e.UserID] = append(res[e.UserID], e)
	}
	return res, rows.Err()
}

func (s *ProfileService) getWorkExperience(ctx context.Context, userIDs []uuid.UUID) (map[uuid.UUID][]models.WorkExperience, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT id, user_id, company, role, start_date, end_date, is_current
		FROM work_experience
		WHERE user_id = ANY($1)
		ORDER BY is_current DESC, start_date DESC
	`, userIDs)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	res := make(map[uuid.UUID][]models.WorkExperience)
	for rows.Next() {
		var w models.WorkExperience
		if err := rows.Scan(&w.ID, &w.UserID, &w.Company, &w.Role, &w.StartDate, &w.EndDate, &w.IsCurrent); err != nil {
			return nil, err
		}
		res[w.UserID] = append(res[w.UserID], w)
	}
	return res, rows.Err()
}

func (s *ProfileService) getSocialLinks(ctx context.Context, userIDs []uuid.UUID) (map[uuid.UUID]*models.SocialLinks, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT user_id, leetcode, linkedin, github, x_handle
		FROM social_links
		WHERE user_id = ANY($1)
	`, userIDs)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	res := make(map[uuid.UUID]*models.SocialLinks)
	for rows.Next() {
		var l models.SocialLinks
		if err := rows.Scan(&l.UserID, &l.LeetCode, &l.LinkedIn, &l.GitHub, &l.XHandle); err != nil {
			return nil, err
		}
		res[l.UserID] = &l
	}
	return res, rows.Err()
}

func scanUserRow(row pgx.Row) (models.User, error) {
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
