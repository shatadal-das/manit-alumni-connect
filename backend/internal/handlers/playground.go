package handlers

import (
	"net/http"
	"strconv"

	"manit-connect/internal/services"
	"manit-connect/internal/utils"
)

type PlaygroundHandler struct {
	svc *services.PlaygroundService
}

func NewPlaygroundHandler(svc *services.PlaygroundService) *PlaygroundHandler {
	return &PlaygroundHandler{svc: svc}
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
