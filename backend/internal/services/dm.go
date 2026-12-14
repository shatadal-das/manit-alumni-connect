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

var (
	ErrForbidden = errors.New("forbidden")
	ErrConflict  = errors.New("conflict")
	ErrBadInput  = errors.New("bad input")
)

type DMService struct {
	pool *pgxpool.Pool
}

func NewDMService(pool *pgxpool.Pool) *DMService {
	return &DMService{pool: pool}
}

type DMRequestView struct {
	ID         uuid.UUID                `json:"id"`
	SenderID   uuid.UUID                `json:"senderId"`
	ReceiverID uuid.UUID                `json:"receiverId"`
	Status     string                   `json:"status"`
	Sender     serializers.PublicAuthor `json:"sender"`
	Receiver   serializers.PublicAuthor `json:"receiver"`
	CreatedAt  time.Time                `json:"createdAt"`
}

type DMRequestsList struct {
	Incoming []DMRequestView `json:"incoming"`
	Outgoing []DMRequestView `json:"outgoing"`
}

type DMMessageView struct {
	ID        uuid.UUID                `json:"id"`
	RequestID uuid.UUID                `json:"requestId"`
	Content   string                   `json:"content"`
	IsDeleted bool                     `json:"isDeleted"`
	Sender    serializers.PublicAuthor `json:"sender"`
	CreatedAt time.Time                `json:"createdAt"`
}

type DMMessagePage struct {
	Messages   []DMMessageView `json:"messages"`
	Page       int             `json:"page"`
	Limit      int             `json:"limit"`
	Total      int             `json:"total"`
	TotalPages int             `json:"totalPages"`
}

func (s *DMService) CreateRequest(ctx context.Context, senderID, receiverID uuid.UUID) (*DMRequestView, error) {
	if senderID == receiverID {
		return nil, ErrBadInput
	}

	var receiverExists bool
	if err := s.pool.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM users WHERE id = $1)`, receiverID).Scan(&receiverExists); err != nil {
		return nil, err
	}
	if !receiverExists {
		return nil, ErrNotFound
	}

	var activeExists bool
	err := s.pool.QueryRow(ctx, `
		SELECT EXISTS(
			SELECT 1 FROM dm_requests
			WHERE status IN ('pending', 'accepted')
			  AND ((sender_id = $1 AND receiver_id = $2) OR (sender_id = $2 AND receiver_id = $1))
		)
	`, senderID, receiverID).Scan(&activeExists)
	if err != nil {
		return nil, err
	}
	if activeExists {
		return nil, ErrConflict
	}

	var id uuid.UUID
	err = s.pool.QueryRow(ctx, `
		INSERT INTO dm_requests (sender_id, receiver_id, status)
		VALUES ($1, $2, 'pending')
		RETURNING id
	`, senderID, receiverID).Scan(&id)
	if err != nil {
		return nil, err
	}

	view, err := s.getRequestByID(ctx, id)
	if err != nil {
		return nil, err
	}
	return &view, nil
}

func (s *DMService) ListRequests(ctx context.Context, userID uuid.UUID) (*DMRequestsList, error) {
	rows, err := s.pool.Query(ctx, dmRequestSelectSQL+`
		WHERE r.sender_id = $1 OR r.receiver_id = $1
		ORDER BY r.created_at DESC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	res := &DMRequestsList{
		Incoming: make([]DMRequestView, 0),
		Outgoing: make([]DMRequestView, 0),
	}

	for rows.Next() {
		req, err := scanDMRequest(rows)
		if err != nil {
			return nil, err
		}
		if req.ReceiverID == userID {
			res.Incoming = append(res.Incoming, req)
		} else {
			res.Outgoing = append(res.Outgoing, req)
		}
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return res, nil
}

func (s *DMService) RespondRequest(ctx context.Context, requestID, actorID uuid.UUID, status string) (*DMRequestView, error) {
	if status != "accepted" && status != "rejected" {
		return nil, ErrBadInput
	}

	existing, err := s.getRawRequest(ctx, requestID)
	if err != nil {
		return nil, err
	}
	if existing.ReceiverID != actorID {
		return nil, ErrForbidden
	}
	if existing.Status != "pending" {
		return nil, ErrConflict
	}

	if _, err := s.pool.Exec(ctx, `UPDATE dm_requests SET status = $1 WHERE id = $2`, status, requestID); err != nil {
		return nil, err
	}

	view, err := s.getRequestByID(ctx, requestID)
	if err != nil {
		return nil, err
	}
	return &view, nil
}

func (s *DMService) ListMessages(ctx context.Context, requestID, userID uuid.UUID, page, limit int) (*DMMessagePage, error) {
	req, err := s.getRawRequest(ctx, requestID)
	if err != nil {
		return nil, err
	}
	if req.SenderID != userID && req.ReceiverID != userID {
		return nil, ErrForbidden
	}
	if req.Status != "accepted" {
		return nil, ErrForbidden
	}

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
	if err := s.pool.QueryRow(ctx, `SELECT COUNT(*) FROM dm_messages WHERE request_id = $1`, requestID).Scan(&total); err != nil {
		return nil, err
	}

	offset := (page - 1) * limit
	rows, err := s.pool.Query(ctx, dmMessageSelectSQL+`
		WHERE m.request_id = $1
		ORDER BY m.created_at DESC
		LIMIT $2 OFFSET $3
	`, requestID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	messages := make([]DMMessageView, 0)
	for rows.Next() {
		msg, err := scanDMMessage(rows)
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

	return &DMMessagePage{
		Messages:   messages,
		Page:       page,
		Limit:      limit,
		Total:      total,
		TotalPages: totalPages,
	}, nil
}

func (s *DMService) CreateMessage(ctx context.Context, senderID, requestID uuid.UUID, content string) (*DMMessageView, []uuid.UUID, error) {
	trimmed := strings.TrimSpace(content)
	if trimmed == "" {
		return nil, nil, errors.New("message content is required")
	}
	if utf8.RuneCountInString(trimmed) > maxMessageLen {
		return nil, nil, errors.New("message exceeds maximum length")
	}

	req, err := s.getRawRequest(ctx, requestID)
	if err != nil {
		return nil, nil, err
	}
	if req.SenderID != senderID && req.ReceiverID != senderID {
		return nil, nil, ErrForbidden
	}
	if req.Status != "accepted" {
		return nil, nil, errors.New("dm request must be accepted before messaging")
	}

	var id uuid.UUID
	err = s.pool.QueryRow(ctx, `
		INSERT INTO dm_messages (request_id, sender_id, content)
		VALUES ($1, $2, $3)
		RETURNING id
	`, requestID, senderID, trimmed).Scan(&id)
	if err != nil {
		return nil, nil, err
	}

	row := s.pool.QueryRow(ctx, dmMessageSelectSQL+` WHERE m.id = $1`, id)
	msg, err := scanDMMessage(row)
	if err != nil {
		return nil, nil, err
	}

	return &msg, []uuid.UUID{req.SenderID, req.ReceiverID}, nil
}

func (s *DMService) DeleteMessage(ctx context.Context, requestID, messageID, actorID uuid.UUID) ([]uuid.UUID, error) {
	var (
		msgRequestID  uuid.UUID
		msgSenderID   uuid.UUID
		reqSenderID   uuid.UUID
		reqReceiverID uuid.UUID
	)
	err := s.pool.QueryRow(ctx, `
		SELECT m.request_id, m.sender_id, r.sender_id, r.receiver_id
		FROM dm_messages m
		JOIN dm_requests r ON r.id = m.request_id
		WHERE m.id = $1
	`, messageID).Scan(&msgRequestID, &msgSenderID, &reqSenderID, &reqReceiverID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	if msgRequestID != requestID {
		return nil, ErrNotFound
	}
	if msgSenderID != actorID {
		return nil, ErrForbidden
	}

	_, err = s.pool.Exec(ctx, `
		UPDATE dm_messages
		SET deleted_at = COALESCE(deleted_at, NOW()), content = ''
		WHERE id = $1
	`, messageID)
	if err != nil {
		return nil, err
	}

	return []uuid.UUID{reqSenderID, reqReceiverID}, nil
}

func (s *DMService) getRawRequest(ctx context.Context, id uuid.UUID) (models.DMRequest, error) {
	var r models.DMRequest
	err := s.pool.QueryRow(ctx, `
		SELECT id, sender_id, receiver_id, status, created_at
		FROM dm_requests
		WHERE id = $1
	`, id).Scan(&r.ID, &r.SenderID, &r.ReceiverID, &r.Status, &r.CreatedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return models.DMRequest{}, ErrNotFound
		}
		return models.DMRequest{}, err
	}
	return r, nil
}

func (s *DMService) getRequestByID(ctx context.Context, id uuid.UUID) (DMRequestView, error) {
	row := s.pool.QueryRow(ctx, dmRequestSelectSQL+` WHERE r.id = $1`, id)
	return scanDMRequest(row)
}

const dmRequestSelectSQL = `
	SELECT
		r.id, r.sender_id, r.receiver_id, r.status, r.created_at,
		su.id, su.name, su.avatar_url, su.is_anonymous, su.passout_year, su.degree,
		ru.id, ru.name, ru.avatar_url, ru.is_anonymous, ru.passout_year, ru.degree
	FROM dm_requests r
	JOIN users su ON su.id = r.sender_id
	JOIN users ru ON ru.id = r.receiver_id
`

func scanDMRequest(row pgx.Row) (DMRequestView, error) {
	var (
		view     DMRequestView
		sender   models.User
		receiver models.User
	)
	err := row.Scan(
		&view.ID, &view.SenderID, &view.ReceiverID, &view.Status, &view.CreatedAt,
		&sender.ID, &sender.Name, &sender.AvatarURL, &sender.IsAnonymous, &sender.PassoutYear, &sender.Degree,
		&receiver.ID, &receiver.Name, &receiver.AvatarURL, &receiver.IsAnonymous, &receiver.PassoutYear, &receiver.Degree,
	)
	if err != nil {
		return DMRequestView{}, err
	}
	view.Sender = serializers.SerializePublicAuthor(sender)
	view.Receiver = serializers.SerializePublicAuthor(receiver)
	return view, nil
}

const dmMessageSelectSQL = `
	SELECT
		m.id, m.request_id, m.content, m.deleted_at, m.created_at,
		u.id, u.name, u.avatar_url, u.is_anonymous, u.passout_year, u.degree
	FROM dm_messages m
	JOIN users u ON u.id = m.sender_id
`

func scanDMMessage(row pgx.Row) (DMMessageView, error) {
	var (
		msg       DMMessageView
		deletedAt *time.Time
		sender    models.User
	)
	err := row.Scan(
		&msg.ID, &msg.RequestID, &msg.Content, &deletedAt, &msg.CreatedAt,
		&sender.ID, &sender.Name, &sender.AvatarURL, &sender.IsAnonymous, &sender.PassoutYear, &sender.Degree,
	)
	if err != nil {
		return DMMessageView{}, err
	}
	msg.IsDeleted = deletedAt != nil
	if msg.IsDeleted {
		msg.Content = ""
	}
	msg.Sender = serializers.SerializePublicAuthor(sender)
	return msg, nil
}
