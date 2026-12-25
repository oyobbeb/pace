// pace 는 단일 바이너리다. 실행 모드만 다르다.
//
//	pace serve     HTTP·WS 진입점
//	pace worker    outbox 소비 (같은 바이너리, 다른 모드)
//	pace migrate   스키마 적용
//
// 셀프호스트 최소 구성이 app + PostgreSQL + 파일 볼륨이 되도록,
// 별도 프로세스를 늘리지 않는다.
package main

import (
	"context"
	"fmt"
	"io/fs"
	"net"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	"github.com/oyobbeb/pace/db"
	"github.com/oyobbeb/pace/internal/api"
	"github.com/oyobbeb/pace/internal/config"
	"github.com/oyobbeb/pace/internal/handoff"
	"github.com/oyobbeb/pace/internal/store"
)

func main() {
	if len(os.Args) < 2 {
		usage()
		os.Exit(2)
	}

	cfg, err := config.Load()
	if err != nil {
		fail(err)
	}

	switch os.Args[1] {
	case "serve":
		fail(serve(cfg, nil))
	case "demo":
		fail(demo(cfg))
	case "migrate":
		fail(migrate(cfg))
	case "worker":
		fail(worker(cfg))
	default:
		usage()
		os.Exit(2)
	}
}

func demo(cfg config.Config) error {
	port := os.Getenv("PACE_DEMO_PORT")
	if port == "" {
		port = "8080"
	}
	n, err := strconv.Atoi(port)
	if err != nil || n < 1 || n > 65535 {
		return fmt.Errorf("invalid PACE_DEMO_PORT")
	}
	cfg.HTTPAddr = net.JoinHostPort("127.0.0.1", port)
	assets := os.DirFS("../apps/web/dist")
	if _, err := fs.Stat(assets, "index.html"); err != nil {
		return fmt.Errorf("웹 빌드가 필요합니다. 저장소 루트에서 make demo 를 실행하세요: %w", err)
	}
	if err := migrate(cfg); err != nil {
		return err
	}
	return serve(cfg, assets)
}

func serve(cfg config.Config, assets fs.FS) error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	database, err := store.Open(ctx, cfg.DatabaseURL)
	if err != nil {
		return fmt.Errorf("DB 연결: %w", err)
	}
	defer database.Close()

	var srv *api.Server
	if assets != nil {
		if err := handoff.Setup(ctx, database); err != nil {
			return err
		}
		srv = api.NewDemo(cfg.HTTPAddr, database, assets)
		fmt.Printf("PACE 인계 워크스페이스  http://%s/\n", srv.Addr())
	} else {
		srv = api.New(cfg.HTTPAddr, database)
	}
	errCh := make(chan error, 1)
	go func() { errCh <- srv.ListenAndServe() }()
	fmt.Printf("pace serve  %s  (GET /healthz)\n", srv.Addr())

	select {
	case err := <-errCh:
		return err
	case <-ctx.Done():
		fmt.Println("\n종료 중")
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		return srv.Shutdown(shutdownCtx)
	}
}

func migrate(cfg config.Config) error {
	applied, err := store.Migrate(context.Background(), cfg.DatabaseURL, db.Migrations, "migrations")
	if err != nil {
		return err
	}
	if len(applied) == 0 {
		fmt.Println("  마이그레이션 최신 상태")
		return nil
	}
	for _, name := range applied {
		fmt.Printf("  적용 %s\n", name)
	}
	return nil
}

// worker 는 outbox 를 lease 로 집어 후속 처리를 한다.
// 쓰기가 필요하면 직접 DB 를 고치지 않고 command.Run 을 부른다.
func worker(cfg config.Config) error {
	return fmt.Errorf("worker 는 아직 구현하지 않았다 (M0 8단계)")
}

func usage() {
	fmt.Fprintln(os.Stderr, "사용법: pace <demo|serve|worker|migrate>")
}

func fail(err error) {
	if err != nil {
		fmt.Fprintf(os.Stderr, "오류: %v\n", err)
		os.Exit(1)
	}
}
