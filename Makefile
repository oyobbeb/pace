.DEFAULT_GOAL := help
SHELL := /bin/bash
-include .env
export

DB_CONTAINER ?= pace-db
PSQL         := docker exec -i $(DB_CONTAINER) psql -U pace -d pace

## help: 사용 가능한 명령
help:
	@grep -E '^## ' $(MAKEFILE_LIST) | sed 's/## /  /' | column -t -s ':'

## db-up: Postgres 를 띄우고 준비될 때까지 기다린다
# 볼륨을 처음 만들 때 뜨는 임시 서버는 소켓만 받는다. TCP 로 물어야 진짜 서버를 기다린다.
db-up:
	@docker compose up -d db
	@printf '  Postgres 대기'
	@for i in {1..40}; do \
	  docker exec $(DB_CONTAINER) pg_isready -h 127.0.0.1 -U pace -d pace >/dev/null 2>&1 && { echo " 준비됨"; exit 0; }; \
	  printf '.'; sleep 1; \
	done; echo " 시간초과"; exit 1

## db-down: Postgres 를 내린다 (데이터는 볼륨에 남는다)
db-down:
	@docker compose down

## db-reset: 볼륨까지 지우고 다시 만든다
db-reset:
	@docker compose down -v
	@$(MAKE) --no-print-directory db-up

## migrate: 마이그레이션 적용 후 제약 테스트 17건을 돌린다
migrate: db-up
	@cd server && go run ./cmd/pace migrate
	@DB_CONTAINER=$(DB_CONTAINER) server/db/constraints_test.sh

## test: Go 테스트 (실제 DB 필요)
test: db-up
	@cd server && PACE_TEST_DATABASE_URL="$(DATABASE_URL)" go test ./... -count=1

## check: 서버와 웹 검사 전부
check: check-server check-ui check-violations

## check-server: Go 포맷·vet·테스트 (실제 DB 필요)
check-server:
	@cd server && gofmt -l . | (! grep .) || { echo "gofmt 필요"; exit 1; }
	@cd server && go vet ./...
	@$(MAKE) --no-print-directory test

## check-ui: 토큰 테스트, 대비 검사, 코드 규칙, 컴포넌트 테스트, 유리 끄기, 웹 타입 검사
check-ui:
	@pnpm --filter @pace/tokens test
	@pnpm --filter @pace/tokens check
	@pnpm exec oxlint
	@node scripts/check-raw-values.mjs
	@node --test scripts/*.test.mjs packages/ui/.storybook/*.test.mjs
	@pnpm --filter @pace/ui typecheck
	@pnpm --filter @pace/ui test
	@pnpm --filter @pace/ui test:behavior
	@pnpm --filter pace-web typecheck

## check-violations: 규칙마다 일부러 어긴 예를 넣어, 검사가 맞는 이유로 잡는지 본다
check-violations:
	@pnpm --filter @pace/tokens build
	@node packages/ui/scripts/verify-violations.mjs

# CI의 러너와 Mac이 같은 그림을 그리도록 브라우저는 늘 같은 amd64 컨테이너에서 돌린다.
SCREENSHOTS := docker run --rm --platform linux/amd64 --ipc=host -v "$(CURDIR)":/work -w /work/packages/ui \
	mcr.microsoft.com/playwright:v1.66.1-noble node node_modules/@playwright/test/cli.js test screenshots

## screenshots: 모든 스토리의 기준 이미지를 다시 찍는다 (Docker 필요)
screenshots: storybook-static
	@$(SCREENSHOTS) --update-snapshots

## screenshots-check: 모든 스토리를 기준 이미지와 비교한다 (Docker 필요)
screenshots-check: storybook-static
	@$(SCREENSHOTS)

# 컨테이너에서는 빌드할 수 없다. node_modules의 네이티브 파일이 이 컴퓨터용이다.
storybook-static: docker-on
	@pnpm --filter @pace/tokens build
	@pnpm --filter @pace/ui build

docker-on:
	@docker info >/dev/null 2>&1 || { echo "Docker를 켜 주세요"; exit 1; }

## demo: 팀 인계 데모 실행 (http://127.0.0.1:8080)
demo: db-up
	@cd apps/web && { test -x node_modules/.bin/vite || pnpm install --frozen-lockfile; } && pnpm build
	@cd server && go run ./cmd/pace demo

## desktop: macOS 설치 이미지와 Pace.app 빌드
desktop:
	@bash desktop/build.sh

## dev-server: API 서버 실행 (:8080)
dev-server: db-up
	@cd server && go run ./cmd/pace serve

## dev-web: 웹 개발 서버 실행 (:5173)
dev-web:
	@cd apps/web && pnpm install --silent && pnpm dev

## build: 웹을 빌드해 서버 바이너리에 넣는다
build:
	@cd apps/web && pnpm install --silent && pnpm build
	@cd server && go build -o bin/pace ./cmd/pace
	@echo "  server/bin/pace"

## rename: Go 모듈 경로를 바꾼다 — make rename MODULE=github.com/org/name
rename:
	@test -n "$(MODULE)" || { echo "MODULE 을 지정하세요"; exit 1; }
	@cd server && old=$$(go list -m) && go mod edit -module $(MODULE) && \
	  grep -rl "$$old" --include='*.go' . | xargs sed -i '' "s|$$old|$(MODULE)|g" && \
	  echo "  $$old → $(MODULE)"

.PHONY: screenshots screenshots-check storybook-static docker-on desktop demo help db-up db-down db-reset migrate test check check-server check-ui check-violations dev-server dev-web build rename
