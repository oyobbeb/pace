package store

import (
	"context"
	_ "embed"

	"github.com/jackc/pgx/v5"
)

//go:embed handoff_demo.sql
var handoffDemoSQL string

// SeedHandoffDemo is invoked only when explicitly starting the local demo.
func (d *DB) SeedHandoffDemo(ctx context.Context) error {
	_, err := d.pool.Exec(ctx, handoffDemoSQL)
	return err
}

// ReadSnapshot runs all reads against the same committed database state.
func (d *DB) ReadSnapshot(ctx context.Context, read func(*Tx) error) error {
	tx, err := d.pool.BeginTx(ctx, pgx.TxOptions{IsoLevel: pgx.RepeatableRead, AccessMode: pgx.ReadOnly})
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	if err := read(&Tx{tx: tx}); err != nil {
		return err
	}
	return tx.Commit(ctx)
}
