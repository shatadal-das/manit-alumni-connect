package handlers

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/google/uuid"
	"manit-connect/internal/services"
	"manit-connect/internal/ws"
)

type playgroundSendPayload struct {
	Content   string     `json:"content"`
	ReplyToID *uuid.UUID `json:"replyToId"`
}

type dmSendPayload struct {
	RequestID uuid.UUID `json:"requestId"`
	Content   string    `json:"content"`
}

func NewWSDispatcher(hub *ws.Hub, playground *services.PlaygroundService, dm *services.DMService) ws.EventDispatcher {
	return func(ctx context.Context, userID uuid.UUID, event string, data json.RawMessage) error {
		switch event {
		case "playground:send":
			var p playgroundSendPayload
			if err := json.Unmarshal(data, &p); err != nil {
				return fmt.Errorf("invalid playground:send payload")
			}
			msg, err := playground.CreateMessage(ctx, userID, p.Content, p.ReplyToID)
			if err != nil {
				return err
			}
			hub.Broadcast("playground:message", msg)
			return nil

		case "dm:send":
			var p dmSendPayload
			if err := json.Unmarshal(data, &p); err != nil || p.RequestID == uuid.Nil {
				return fmt.Errorf("invalid dm:send payload")
			}
			msg, participants, err := dm.CreateMessage(ctx, userID, p.RequestID, p.Content)
			if err != nil {
				return err
			}
			hub.SendToUsers(participants, "dm:message", msg)
			return nil

		default:
			return fmt.Errorf("unknown event: %s", event)
		}
	}
}
