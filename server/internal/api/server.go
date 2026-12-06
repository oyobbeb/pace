// Package api 는 HTTP 진입점이다. 여기서 업무 규칙을 다루지 않는다.
// 요청을 받아 명령 봉투로 바꾸고 command.Run 에 넘기는 것까지가 이 계층의 일이다.
//
// 라우터는 표준 net/http 다. Go 1.22 부터 ServeMux 가 메서드와 경로 변수를 받으므로
// ("GET /workspaces/{ws}") 프레임워크가 주던 라우팅은 표준에 있다.
// Gin 은 모듈 60개 중 44개를 끌고 왔고, 그중 가장 큰 덩어리(binding·validator)는
// GraphQL 이 요청 파싱을 맡는 이 제품에서 쓰이지 않는다. 2026-09-15 측정 후 제거.
package api

import (
	"context"
	"io/fs"
	"net"
	"net/http"
	"time"

	"github.com/oyobbeb/pace/internal/api/rest"
	"github.com/oyobbeb/pace/internal/store"
)

type Server struct {
	http *http.Server
}

func New(addr string, db *store.DB) *Server {
	mux := http.NewServeMux()
	rest.Mount(mux, db)

	// GraphQL 과 WS 는 3단계에서 붙는다. 둘 다 http.Handler 라 mux 에 그대로 걸린다.
	//   mux.Handle("POST /graphql", graphql.Handler(db))
	//   mux.Handle("GET /sync",     sync.Handler(db))

	return newServer(addr, mux)
}

func NewDemo(addr string, db *store.DB, assets fs.FS) *Server {
	mux := http.NewServeMux()
	rest.Mount(mux, db)
	rest.MountHandoff(mux, db)
	mux.Handle("GET /", http.FileServerFS(assets))
	guard := http.NewCrossOriginProtection().Handler(mux)
	return newServer(addr, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		host, _, err := net.SplitHostPort(r.Host)
		if err != nil {
			host = r.Host
		}
		if host != "127.0.0.1" && host != "localhost" && host != "::1" {
			http.Error(w, "local demo only", http.StatusForbidden)
			return
		}
		guard.ServeHTTP(w, r)
	}))
}

func newServer(addr string, handler http.Handler) *Server {
	return &Server{http: &http.Server{
		Addr:              addr,
		Handler:           chain(handler, recoverer, accessLog),
		ReadHeaderTimeout: 10 * time.Second,
	}}
}

func (s *Server) Addr() string { return s.http.Addr }

func (s *Server) ListenAndServe() error {
	if err := s.http.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		return err
	}
	return nil
}

func (s *Server) Shutdown(ctx context.Context) error { return s.http.Shutdown(ctx) }
