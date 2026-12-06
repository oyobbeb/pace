package api

import (
	"log/slog"
	"net/http"
	"runtime/debug"
	"time"
)

// Middleware 는 http.Handler 를 감싸는 표준 모양이다.
// 프레임워크의 c.Next()·c.Abort() 대신, 다음을 부르지 않으면 그게 곧 중단이다.
type Middleware func(http.Handler) http.Handler

// chain 은 mw[0] 이 가장 바깥이 되도록 감싼다. chain(h, a, b) = a(b(h)).
func chain(h http.Handler, mw ...Middleware) http.Handler {
	for i := len(mw) - 1; i >= 0; i-- {
		h = mw[i](h)
	}
	return h
}

// recoverer 는 핸들러의 패닉이 서버를 죽이지 않게 한다.
// 패닉은 버그다. 500 을 내고 스택을 남기되, 클라이언트에는 내부를 보이지 않는다.
func recoverer(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if p := recover(); p != nil {
				slog.Error("handler panic",
					"method", r.Method, "path", r.URL.Path,
					"panic", p, "stack", string(debug.Stack()))
				http.Error(w, `{"error":"internal"}`, http.StatusInternalServerError)
			}
		}()
		next.ServeHTTP(w, r)
	})
}

// accessLog 는 요청 한 줄을 남긴다. 본문·토큰·쿼리스트링은 적지 않는다.
func accessLog(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		sw := &statusWriter{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(sw, r)
		slog.Info("http",
			"method", r.Method, "path", r.URL.Path,
			"status", sw.status, "ms", time.Since(start).Milliseconds())
	})
}

// statusWriter 는 응답 코드를 기억한다. 표준 ResponseWriter 는 쓴 뒤에 알려주지 않는다.
type statusWriter struct {
	http.ResponseWriter
	status int
}

func (s *statusWriter) WriteHeader(code int) {
	s.status = code
	s.ResponseWriter.WriteHeader(code)
}

// Unwrap 은 http.ResponseController 가 Flush·Hijack 같은 선택 기능을 찾게 한다.
// WS 업그레이드(3단계)가 이걸 통해 원래 writer 에 닿는다.
func (s *statusWriter) Unwrap() http.ResponseWriter { return s.ResponseWriter }
