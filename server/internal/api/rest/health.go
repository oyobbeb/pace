package rest

import (
	"context"
	"net/http"
	"time"

	"github.com/oyobbeb/pace/internal/store"
)

// Mount 는 GraphQL 이 다루지 않는 HTTP 경로를 붙인다.
// 인증 콜백과 파일 업로드도 여기로 온다.
func Mount(mux *http.ServeMux, db *store.DB) {
	mux.HandleFunc("GET /healthz", healthz(db))
}

// healthz 는 프로세스가 살아 있는지가 아니라 DB 까지 닿는지를 본다.
// 컨테이너 재시작 판단에 쓰이므로 거짓 초록을 내면 안 된다.
func healthz(db *store.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()

		if err := db.Ping(ctx); err != nil {
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{
				"status": "degraded",
				"db":     err.Error(),
			})
			return
		}
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok", "db": "ok"})
	}
}
