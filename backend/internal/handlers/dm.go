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

type DMHandler struct {
	svc *services.DMService
	hub *ws.Hub
}

func NewDMHandler(svc *services.DMService, hub *ws.Hub) *DMHandler {
	return &DMHandler{svc: svc, hub: hub}
}

type createDMRequestReq struct {
	ReceiverID uuid.UUID `json:"receiverId"`
}

type respondDMRequestReq struct {
	Status string `json:"status"`
}

func (h *DMHandler) CreateRequest(w http.ResponseWriter, r *http.Request) {
	senderID, ok := middleware.UserIDFromContext(r.Context())
	if !ok {
		utils.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	var req createDMRequestReq
	if err := utils.DecodeJSON(w, r, &req); err != nil || req.ReceiverID == uuid.Nil {
		utils.WriteError(w, http.StatusBadRequest, "valid receiverId is required")
		return
	}

	created, err := h.svc.CreateRequest(r.Context(), senderID, req.ReceiverID)
	if err != nil {
		switch {
		case errors.Is(err, services.ErrBadInput):
			utils.WriteError(w, http.StatusBadRequest, "cannot send dm request to yourself")
		case errors.Is(err, services.ErrNotFound):
			utils.WriteError(w, http.StatusNotFound, "receiver not found")
		case errors.Is(err, services.ErrConflict):
			utils.WriteError(w, http.StatusConflict, "dm request or connection already exists")
		default:
			utils.WriteError(w, http.StatusInternalServerError, "failed to create dm request")
		}
		return
	}

	if h.hub != nil {
		h.hub.SendToUsers([]uuid.UUID{req.ReceiverID}, "dm:request", created)
	}

	utils.WriteJSON(w, http.StatusCreated, created)
}

func (h *DMHandler) ListRequests(w http.ResponseWriter, r *http.Request) {
	userID, ok := middleware.UserIDFromContext(r.Context())
	if !ok {
		utils.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	list, err := h.svc.ListRequests(r.Context(), userID)
	if err != nil {
		utils.WriteError(w, http.StatusInternalServerError, "failed to list dm requests")
		return
	}

	utils.WriteJSON(w, http.StatusOK, list)
}

func (h *DMHandler) RespondRequest(w http.ResponseWriter, r *http.Request) {
	userID, ok := middleware.UserIDFromContext(r.Context())
	if !ok {
		utils.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	requestID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		utils.WriteError(w, http.StatusBadRequest, "invalid request id")
		return
	}

	var req respondDMRequestReq
	if err := utils.DecodeJSON(w, r, &req); err != nil {
		utils.WriteError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	updated, err := h.svc.RespondRequest(r.Context(), requestID, userID, req.Status)
	if err != nil {
		switch {
		case errors.Is(err, services.ErrBadInput):
			utils.WriteError(w, http.StatusBadRequest, "status must be accepted or rejected")
		case errors.Is(err, services.ErrNotFound):
			utils.WriteError(w, http.StatusNotFound, "dm request not found")
		case errors.Is(err, services.ErrForbidden):
			utils.WriteError(w, http.StatusForbidden, "only the receiver can respond to this request")
		case errors.Is(err, services.ErrConflict):
			utils.WriteError(w, http.StatusConflict, "dm request already resolved")
		default:
			utils.WriteError(w, http.StatusInternalServerError, "failed to update dm request")
		}
		return
	}

	if h.hub != nil {
		h.hub.SendToUsers([]uuid.UUID{updated.SenderID, updated.ReceiverID}, "dm:request_updated", updated)
	}

	utils.WriteJSON(w, http.StatusOK, updated)
}

func (h *DMHandler) ListMessages(w http.ResponseWriter, r *http.Request) {
	userID, ok := middleware.UserIDFromContext(r.Context())
	if !ok {
		utils.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	requestID, err := uuid.Parse(chi.URLParam(r, "requestId"))
	if err != nil {
		utils.WriteError(w, http.StatusBadRequest, "invalid requestId")
		return
	}

	q := r.URL.Query()
	page, _ := strconv.Atoi(q.Get("page"))
	limit, _ := strconv.Atoi(q.Get("limit"))

	res, err := h.svc.ListMessages(r.Context(), requestID, userID, page, limit)
	if err != nil {
		switch {
		case errors.Is(err, services.ErrNotFound):
			utils.WriteError(w, http.StatusNotFound, "dm request not found")
		case errors.Is(err, services.ErrForbidden):
			utils.WriteError(w, http.StatusForbidden, "dm access denied or request not accepted")
		default:
			utils.WriteError(w, http.StatusInternalServerError, "failed to load dm messages")
		}
		return
	}

	utils.WriteJSON(w, http.StatusOK, res)
}

func (h *DMHandler) DeleteMessage(w http.ResponseWriter, r *http.Request) {
	userID, ok := middleware.UserIDFromContext(r.Context())
	if !ok {
		utils.WriteError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	requestID, err := uuid.Parse(chi.URLParam(r, "requestId"))
	if err != nil {
		utils.WriteError(w, http.StatusBadRequest, "invalid requestId")
		return
	}

	messageID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		utils.WriteError(w, http.StatusBadRequest, "invalid message id")
		return
	}

	participants, err := h.svc.DeleteMessage(r.Context(), requestID, messageID, userID)
	if err != nil {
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
		h.hub.SendToUsers(participants, "dm:delete", map[string]uuid.UUID{
			"requestId": requestID,
			"id":        messageID,
		})
	}

	utils.WriteJSON(w, http.StatusOK, map[string]any{
		"requestId": requestID,
		"id":        messageID,
		"isDeleted": true,
	})
}
