package rest

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"mime"
	"net/http"

	"github.com/oyobbeb/pace/internal/command"
	"github.com/oyobbeb/pace/internal/handoff"
	"github.com/oyobbeb/pace/internal/store"
)

// MountHandoff is used only by the loopback demo, which acts as a single sample user.
func MountHandoff(mux *http.ServeMux, db *store.DB) {
	mux.HandleFunc("GET /api/handoff", func(w http.ResponseWriter, r *http.Request) {
		board, err := handoff.Snapshot(r.Context(), db)
		handoffResponse(w, board, err)
	})
	for _, op := range []string{"createTask", "reassignTask", "sendMessage", "setLeave"} {
		mux.HandleFunc("POST /api/handoff/"+op, func(w http.ResponseWriter, r *http.Request) {
			mediaType, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
			if mediaType != "application/json" {
				writeJSON(w, http.StatusUnsupportedMediaType, map[string]string{"error": "JSON 본문이 필요합니다."})
				return
			}
			dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 32<<10))
			dec.DisallowUnknownFields()
			var input handoff.Input
			if err := dec.Decode(&input); err != nil || dec.Decode(new(any)) != io.EOF {
				writeJSON(w, http.StatusBadRequest, map[string]string{"error": "요청 형식을 확인해 주세요."})
				return
			}
			result, err := handoff.Apply(r.Context(), db, op, input)
			handoffResponse(w, result, err)
		})
	}
}

func handoffResponse(w http.ResponseWriter, result any, err error) {
	w.Header().Set("Cache-Control", "no-store")
	switch {
	case err == nil:
		writeJSON(w, http.StatusOK, result)
	case errors.Is(err, handoff.ErrInvalid):
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
	case errors.Is(err, handoff.ErrConflict), errors.Is(err, command.ErrVersionConflict), errors.Is(err, command.ErrIdempotencyMismatch):
		writeJSON(w, http.StatusConflict, map[string]string{"error": "변경 내용이 충돌합니다. 최신 내용을 확인해 주세요."})
	default:
		slog.Error("handoff request", "err", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "작업을 처리할 수 없습니다."})
	}
}
