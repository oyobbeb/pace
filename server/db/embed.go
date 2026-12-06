// Package db 는 마이그레이션 SQL 을 바이너리에 담는다.
// 운영자가 저장소를 받지 않아도 `pace migrate` 한 번이면 스키마가 선다.
package db

import "embed"

//go:embed migrations/*.sql
var Migrations embed.FS
