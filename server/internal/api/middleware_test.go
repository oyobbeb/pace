package api

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

// 패닉이 서버를 죽이지 않고 500 으로 바뀌는지. 이게 깨지면 핸들러 버그 하나가 전체를 내린다.
func TestRecoverer_패닉을_500으로_바꾼다(t *testing.T) {
	boom := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		panic("핸들러 버그")
	})
	rec := httptest.NewRecorder()
	recoverer(boom).ServeHTTP(rec, httptest.NewRequest("GET", "/x", nil))

	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("500 이어야 하는데 %d", rec.Code)
	}
	if body := rec.Body.String(); body == "" || body[0] != '{' {
		t.Fatalf("JSON 오류 본문이어야 하는데 %q", body)
	}
}

// 다음을 부르지 않으면 곧 중단이다. chain 의 순서가 바깥→안쪽인지도 여기서 확인한다.
func TestChain_바깥에서_끊으면_안쪽은_실행되지_않는다(t *testing.T) {
	var order []string
	mark := func(name string, stop bool) Middleware {
		return func(next http.Handler) http.Handler {
			return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
				order = append(order, name)
				if stop {
					w.WriteHeader(http.StatusUnauthorized)
					return
				}
				next.ServeHTTP(w, r)
			})
		}
	}
	inner := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		order = append(order, "handler")
	})

	rec := httptest.NewRecorder()
	chain(inner, mark("outer", false), mark("auth", true), mark("never", false)).
		ServeHTTP(rec, httptest.NewRequest("GET", "/x", nil))

	want := "outer,auth"
	if got := join(order); got != want {
		t.Fatalf("실행 순서 %q, 기대 %q", got, want)
	}
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("401 이어야 하는데 %d", rec.Code)
	}
}

// 접근 로그가 실제 응답 코드를 잡는지. 기본 200 으로 잘못 찍히면 장애를 못 본다.
func TestStatusWriter_응답코드를_기억한다(t *testing.T) {
	rec := httptest.NewRecorder()
	sw := &statusWriter{ResponseWriter: rec, status: http.StatusOK}
	sw.WriteHeader(http.StatusServiceUnavailable)

	if sw.status != http.StatusServiceUnavailable {
		t.Fatalf("503 을 기억해야 하는데 %d", sw.status)
	}
	if rec.Code != http.StatusServiceUnavailable {
		t.Fatalf("원래 writer 에도 503 이 전달돼야 하는데 %d", rec.Code)
	}
}

func join(s []string) string {
	out := ""
	for i, v := range s {
		if i > 0 {
			out += ","
		}
		out += v
	}
	return out
}
