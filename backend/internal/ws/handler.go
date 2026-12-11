package ws

import (
	"context"
	"net/http"
	"strings"

	"github.com/gorilla/websocket"
	"manit-connect/internal/utils"
)

func ServeWS(hub *Hub, jwtSecret, frontendURL string, dispatcher EventDispatcher) http.HandlerFunc {
	allowedOrigins := make(map[string]struct{})
	for _, o := range strings.Split(frontendURL, ",") {
		if trimmed := strings.TrimSpace(o); trimmed != "" {
			allowedOrigins[trimmed] = struct{}{}
		}
	}

	upgrader := websocket.Upgrader{
		ReadBufferSize:  1024,
		WriteBufferSize: 1024,
		CheckOrigin: func(r *http.Request) bool {
			origin := r.Header.Get("Origin")
			if origin == "" {
				return true
			}
			_, ok := allowedOrigins[origin]
			return ok
		},
	}

	return func(w http.ResponseWriter, r *http.Request) {
		tokenStr := extractWSToken(r)
		if tokenStr == "" {
			utils.WriteError(w, http.StatusUnauthorized, "unauthorized")
			return
		}

		claims, err := utils.ParseToken(tokenStr, jwtSecret)
		if err != nil {
			utils.WriteError(w, http.StatusUnauthorized, "invalid or expired token")
			return
		}

		conn, err := upgrader.Upgrade(w, r, nil)
		if err != nil {
			return
		}

		client := NewClient(hub, conn, claims.UserID, dispatcher)
		hub.register <- client

		go client.writePump()
		go client.readPump(context.Background())
	}
}

func extractWSToken(r *http.Request) string {
	authHeader := r.Header.Get("Authorization")
	if len(authHeader) > 7 && strings.EqualFold(authHeader[:7], "Bearer ") {
		return strings.TrimSpace(authHeader[7:])
	}
	if q := strings.TrimSpace(r.URL.Query().Get("token")); q != "" {
		return q
	}
	if cookie, err := r.Cookie("token"); err == nil {
		return cookie.Value
	}
	return ""
}
