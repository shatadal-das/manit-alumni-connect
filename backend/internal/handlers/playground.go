package handlers

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"manit-connect/internal/middleware"
	"manit-connect/internal/services"
	"manit-connect/internal/utils"
	"manit-connect/internal/ws"
)

type PlaygroundHandler struct {
	svc *services.PlaygroundService
	hub *ws.Hub
}

func NewPlaygroundHandler(svc *services.PlaygroundService, hub *ws.Hub) *PlaygroundHandler {
	return &PlaygroundHandler{svc: svc, hub: hub}
}

func (h *PlaygroundHandler) ListMessages(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	page, _ := strconv.Atoi(q.Get("page"))
	limit, _ := strconv.Atoi(q.Get("limit"))

	res, err := h.svc.ListMessages(r.Context(), page, limit)
	if err != nil {
		utils.WriteError(w, http.StatusInternalServerError, "failed to load messages")
		return
	}

	utils.WriteJSON(w, http.StatusOK, res)
}

func (h *PlaygroundHandler) DeleteMessage(w http.ResponseWriter, r *http.Request) {
	userID, ok := middleware.UserIDFromContext(r.Context())
	if !ok {
		utils.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		utils.WriteError(w, http.StatusBadRequest, "invalid message id")
		return
	}

	if err := h.svc.DeleteMessage(r.Context(), id, userID); err != nil {
		switch {
		case errors.Is(err, services.ErrNotFound):
			utils.WriteError(w, http.StatusNotFound, "message not found")
		case errors.Is(err, services.ErrForbidden):
			utils.WriteError(w, http.StatusForbidden, "only the sender can delete this message")
		default:
			utils.WriteError(w, http.StatusInternalServerError, "failed to delete message")
		}
		return
	}

	if h.hub != nil {
		h.hub.Broadcast("playground:delete", map[string]uuid.UUID{"id": id})
	}

	utils.WriteJSON(w, http.StatusOK, map[string]any{"id": id, "isDeleted": true})
}
