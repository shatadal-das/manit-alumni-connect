package ws

import (
	"context"
	"encoding/json"
	"log"

	"github.com/google/uuid"
)

type Envelope struct {
	Event string `json:"event"`
	Data  any    `json:"data"`
}

type InboundMessage struct {
	Event string          `json:"event"`
	Data  json.RawMessage `json:"data"`
}

type EventDispatcher func(ctx context.Context, userID uuid.UUID, event string, data json.RawMessage) error

type targetedMsg struct {
	userIDs []uuid.UUID
	payload []byte
}

type Hub struct {
	clients    map[uuid.UUID]map[*Client]struct{}
	register   chan *Client
	unregister chan *Client
	broadcast  chan []byte
	targeted   chan targetedMsg
}

func NewHub() *Hub {
	return &Hub{
		clients:    make(map[uuid.UUID]map[*Client]struct{}),
		register:   make(chan *Client),
		unregister: make(chan *Client),
		broadcast:  make(chan []byte, 256),
		targeted:   make(chan targetedMsg, 256),
	}
}

func (h *Hub) Run(ctx context.Context) {
	for {
		select {
		case <-ctx.Done():
			for uid, conns := range h.clients {
				for c := range conns {
					close(c.send)
				}
				delete(h.clients, uid)
			}
			return

		case c := <-h.register:
			if h.clients[c.userID] == nil {
				h.clients[c.userID] = make(map[*Client]struct{})
			}
			h.clients[c.userID][c] = struct{}{}

		case c := <-h.unregister:
			h.removeClient(c)

		case msg := <-h.broadcast:
			for _, conns := range h.clients {
				for c := range conns {
					h.push(c, msg)
				}
			}

		case tm := <-h.targeted:
			for _, uid := range tm.userIDs {
				for c := range h.clients[uid] {
					h.push(c, tm.payload)
				}
			}
		}
	}
}

func (h *Hub) Broadcast(event string, data any) {
	b, err := json.Marshal(Envelope{Event: event, Data: data})
	if err != nil {
		log.Printf("ws marshal error: %v", err)
		return
	}
	select {
	case h.broadcast <- b:
	default:
		log.Printf("ws broadcast buffer full")
	}
}

func (h *Hub) SendToUsers(userIDs []uuid.UUID, event string, data any) {
	b, err := json.Marshal(Envelope{Event: event, Data: data})
	if err != nil {
		log.Printf("ws marshal error: %v", err)
		return
	}
	select {
	case h.targeted <- targetedMsg{userIDs: userIDs, payload: b}:
	default:
		log.Printf("ws targeted buffer full")
	}
}

func (h *Hub) push(c *Client, msg []byte) {
	select {
	case c.send <- msg:
	default:
		h.removeClient(c)
	}
}

func (h *Hub) removeClient(c *Client) {
	conns, ok := h.clients[c.userID]
	if !ok {
		return
	}
	if _, exists := conns[c]; exists {
		delete(conns, c)
		close(c.send)
		if len(conns) == 0 {
			delete(h.clients, c.userID)
		}
	}
}
