package ws

import (
	"context"
	"encoding/json"
	"testing"
	"time"

	"github.com/google/uuid"
)

func TestHubBroadcastAndTargeted(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	hub := NewHub()
	go hub.Run(ctx)

	u1 := uuid.New()
	u2 := uuid.New()

	c1 := NewClient(hub, nil, u1, nil)
	c2 := NewClient(hub, nil, u2, nil)
	hub.register <- c1
	hub.register <- c2

	time.Sleep(10 * time.Millisecond)

	hub.Broadcast("playground:message", map[string]string{"text": "hi all"})

	for _, c := range []*Client{c1, c2} {
		select {
		case raw := <-c.send:
			var env Envelope
			if err := json.Unmarshal(raw, &env); err != nil {
				t.Fatalf("unmarshal: %v", err)
			}
			if env.Event != "playground:message" {
				t.Fatalf("unexpected event: %s", env.Event)
			}
		case <-time.After(time.Second):
			t.Fatal("timed out waiting for broadcast")
		}
	}

	hub.SendToUsers([]uuid.UUID{u1}, "dm:message", map[string]string{"text": "secret"})

	select {
	case raw := <-c1.send:
		var env Envelope
		_ = json.Unmarshal(raw, &env)
		if env.Event != "dm:message" {
			t.Fatalf("unexpected event: %s", env.Event)
		}
	case <-time.After(time.Second):
		t.Fatal("timed out waiting for targeted dm")
	}

	select {
	case raw := <-c2.send:
		t.Fatalf("u2 should not receive targeted message for u1: %s", string(raw))
	case <-time.After(30 * time.Millisecond):
	}
}
