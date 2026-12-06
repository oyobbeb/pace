package rest

import (
	"encoding/json"
	"log/slog"
	"net/http"
)

// writeJSON 은 응답 하나를 JSON 으로 쓴다.
// 인코딩 실패는 이미 헤더가 나간 뒤라 클라이언트에 알릴 수 없다. 로그로만 남긴다.
func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		slog.Error("json encode", "err", err)
	}
}
