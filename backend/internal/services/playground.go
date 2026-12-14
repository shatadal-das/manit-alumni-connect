package services

import (
	"context"
	"errors"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"manit-connect/internal/models"
	"manit-connect/internal/serializers"
)

const maxMessageLen = 4000

type PlaygroundService struct {
	pool *pgxpool.Pool
}

func NewPlaygroundService(pool *pgxpool.Pool) *PlaygroundService {
	return &PlaygroundService{pool: pool}
}

type ReplySnippet struct {
	ID        uuid.UUID                `json:"id"`
	Content   string                   `json:"content"`
	IsDeleted bool                     `json:"isDeleted"`
	Sender    serializers.PublicAuthor `json:"sender"`
}

type PlaygroundMessageView struct {
	ID        uuid.UUID                `json:"id"`
	Content   string                   `json:"content"`
	IsDeleted bool                     `json:"isDeleted"`
	ReplyToID *uuid.UUID               `json:"replyToId"`
	ReplyTo   *ReplySnippet            `json:"replyTo"`
	Sender    serializers.PublicAuthor `json:"sender"`
	CreatedAt time.Time                `json:"createdAt"`
}

type PlaygroundPage struct {
	Messages   []PlaygroundMessageView `json:"messages"`
	Page       int                     `json:"page"`
	Limit      int                     `json:"limit"`
	Total      int                     `json:"total"`
	TotalPages int                     `json:"totalPages"`
}

func (s *PlaygroundService) ListMessages(ctx context.Context, page, limit int) (*PlaygroundPage, error) {
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = 50
	}
	if limit > 100 {
		limit = 100
	}

	var total int
	if err := s.pool.QueryRow(ctx, `SELECT COUNT(*) FROM playground_messages`).Scan(&total); err != nil {
		return nil, err
	}

	offset := (page - 1) * limit
	rows, err := s.pool.Query(ctx, playgroundSelectSQL+`
		ORDER BY m.created_at DESC
		LIMIT $1 OFFSET $2
	`, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	messages := make([]PlaygroundMessageView, 0)
	for rows.Next() {
		msg, err := scanPlaygroundMessage(rows)
		if err != nil {
			return nil, err
		}
		messages = append(messages, msg)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	totalPages := (total + limit - 1) / limit
	if totalPages == 0 {
		totalPages = 1
	}

	return &PlaygroundPage{
		Messages:   messages,
		Page:       page,
		Limit:      limit,
		Total:      total,
		TotalPages: totalPages,
	}, nil
}

func (s *PlaygroundService) CreateMessage(ctx context.Context, senderID uuid.UUID, content string, replyToID *uuid.UUID) (*PlaygroundMessageView, error) {
	trimmed := strings.TrimSpace(content)
	if trimmed == "" {
		return nil, errors.New("message content is required")
	}
	if utf8.RuneCountInString(trimmed) > maxMessageLen {
		return nil, errors.New("message exceeds maximum length")
	}

	if replyToID != nil {
		var exists bool
		if err := s.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM playground_messages WHERE id = $1)`, *replyToID).Scan(&exists); err != nil {
			return nil, err
		}
		if !exists {
			return nil, errors.New("replyToId message not found")
		}
	}

	var id uuid.UUID
	err := s.pool.QueryRow(ctx, `
		INSERT INTO playground_messages (sender_id, content, reply_to_id)
		VALUES ($1, $2, $3)
		RETURNING id
	`, senderID, trimmed, replyToID).Scan(&id)
	if err != nil {
		return nil, err
	}

	msg, err := s.getMessageByID(ctx, id)
	if err != nil {
		return nil, err
	}
	return &msg, nil
}

func (s *PlaygroundService) DeleteMessage(ctx context.Context, messageID, actorID uuid.UUID) error {
	var senderID uuid.UUID
	err := s.pool.QueryRow(ctx, `SELECT sender_id FROM playground_messages WHERE id = $1`, messageID).Scan(&senderID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return ErrNotFound
		}
		return err
	}
	if senderID != actorID {
		return ErrForbidden
	}

	_, err = s.pool.Exec(ctx, `
		UPDATE playground_messages
		SET deleted_at = COALESCE(deleted_at, NOW()), content = ''
		WHERE id = $1
	`, messageID)
	return err
}

func (s *PlaygroundService) getMessageByID(ctx context.Context, id uuid.UUID) (PlaygroundMessageView, error) {
	row := s.pool.QueryRow(ctx, playgroundSelectSQL+` WHERE m.id = $1`, id)
	return scanPlaygroundMessage(row)
}

const playgroundSelectSQL = `
	SELECT
		m.id, m.content, m.deleted_at, m.reply_to_id, m.created_at,
		u.id, u.name, u.avatar_url, u.is_anonymous, u.passout_year, u.degree, cw.company,
		rm.id, rm.content, rm.deleted_at,
		ru.id, ru.name, ru.avatar_url, ru.is_anonymous, ru.passout_year, ru.degree, rcw.company
	FROM playground_messages m
	JOIN users u ON u.id = m.sender_id
	LEFT JOIN LATERAL (
		SELECT company FROM work_experience
		WHERE user_id = u.id AND is_current = TRUE
		ORDER BY start_date DESC LIMIT 1
	) cw ON TRUE
	LEFT JOIN playground_messages rm ON rm.id = m.reply_to_id
	LEFT JOIN users ru ON ru.id = rm.sender_id
	LEFT JOIN LATERAL (
		SELECT company FROM work_experience
		WHERE user_id = ru.id AND is_current = TRUE
		ORDER BY start_date DESC LIMIT 1
	) rcw ON TRUE
`

func scanPlaygroundMessage(row pgx.Row) (PlaygroundMessageView, error) {
	var (
		msg            PlaygroundMessageView
		deletedAt      *time.Time
		sender         models.User
		senderCompany  *string
		replyID        *uuid.UUID
		replyText      *string
		replyDeletedAt *time.Time
		rSenderID      *uuid.UUID
		rName          *string
		rAvatar        *string
		rAnon          *bool
		rYear          *int
		rDegree        *string
		rCompany       *string
	)

	err := row.Scan(
		&msg.ID, &msg.Content, &deletedAt, &msg.ReplyToID, &msg.CreatedAt,
		&sender.ID, &sender.Name, &sender.AvatarURL, &sender.IsAnonymous, &sender.PassoutYear, &sender.Degree, &senderCompany,
		&replyID, &replyText, &replyDeletedAt,
		&rSenderID, &rName, &rAvatar, &rAnon, &rYear, &rDegree, &rCompany,
	)
	if err != nil {
		return PlaygroundMessageView{}, err
	}

	msg.IsDeleted = deletedAt != nil
	if msg.IsDeleted {
		msg.Content = ""
	}
	msg.Sender = serializers.SerializePublicAuthorWithCompany(sender, senderCompany)

	if replyID != nil && replyText != nil && rSenderID != nil && rName != nil && rAnon != nil && rYear != nil && rDegree != nil {
		replyAuthor := serializers.SerializePublicAuthorWithCompany(models.User{
			ID:          *rSenderID,
			Name:        *rName,
			AvatarURL:   rAvatar,
			IsAnonymous: *rAnon,
			PassoutYear: *rYear,
			Degree:      *rDegree,
		}, rCompany)
		replyDeleted := replyDeletedAt != nil
		snippet := truncateSnippet(*replyText, 160)
		if replyDeleted {
			snippet = ""
		}
		msg.ReplyTo = &ReplySnippet{
			ID:        *replyID,
			Content:   snippet,
			IsDeleted: replyDeleted,
			Sender:    replyAuthor,
		}
	}

	return msg, nil
}

func truncateSnippet(s string, maxRunes int) string {
	runes := []rune(s)
	if len(runes) <= maxRunes {
		return s
	}
	return string(runes[:maxRunes]) + "..."
}
