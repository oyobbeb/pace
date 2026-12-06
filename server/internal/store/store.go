// Package store 는 PostgreSQL 접근을 담당한다.
//
// 규칙 하나: 이 패키지의 질의 함수는 전부 *Tx 를 통해서만 노출된다.
// 스스로 커넥션을 열지 않으므로, 업무 쓰기는 command.Run 이 만든 트랜잭션 안에서만 일어난다.
// 이 규칙은 architecture_test.go 가 검사한다.
package store

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type DB struct{ pool *pgxpool.Pool }

func Open(ctx context.Context, url string) (*DB, error) {
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		return nil, err
	}
	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, err
	}
	return &DB{pool: pool}, nil
}

func (d *DB) Close() { d.pool.Close() }

// Ping 은 헬스체크용이다. 쓰기 경로가 아니므로 트랜잭션을 열지 않는다.
func (d *DB) Ping(ctx context.Context) error { return d.pool.Ping(ctx) }

// Begin 은 command.Run 전용이다. 다른 패키지에서 부르지 마라.
// 업무 쓰기가 잠금 순서·멱등성·Outbox 기록을 건너뛰게 된다.
func (d *DB) Begin(ctx context.Context) (*Tx, error) {
	tx, err := d.pool.Begin(ctx)
	if err != nil {
		return nil, err
	}
	return &Tx{tx: tx}, nil
}

// Tx 는 열린 트랜잭션 안에서만 쓸 수 있는 질의 핸들이다.
type Tx struct{ tx pgx.Tx }

func (t *Tx) Exec(ctx context.Context, sql string, args ...any) error {
	_, err := t.tx.Exec(ctx, sql, args...)
	return err
}

func (t *Tx) QueryRow(ctx context.Context, sql string, args ...any) pgx.Row {
	return t.tx.QueryRow(ctx, sql, args...)
}

func (t *Tx) Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error) {
	return t.tx.Query(ctx, sql, args...)
}

func (t *Tx) Commit(ctx context.Context) error   { return t.tx.Commit(ctx) }
func (t *Tx) Rollback(ctx context.Context) error { return t.tx.Rollback(ctx) }

// ErrNoRows 는 호출자가 pgx 를 직접 import 하지 않도록 다시 노출한다.
var ErrNoRows = pgx.ErrNoRows
