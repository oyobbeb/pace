# PACE

**People · Availability · Conversations · Execution**

PACE is a self-hosted collaboration tool for teams. It is meant to connect conversations, documents, decisions, tasks, schedules and people's availability in one workspace. A task keeps its link to the message it came from, and you can see who is away before you assign it.

- **Status:** early. A handoff demo runs on your own machine. Team sign-in and production deployment do not exist yet.
- **Language:** the product UI and its sample data are in Korean. This README adds English glosses. Many code comments and command messages are still in Korean too.
- **Name:** PACE is a working name. The public product name is not decided.

## What works today

| Area | Works | Not there yet |
|---|---|---|
| Handoff demo | Turn a message into a task, check the assignee's time off against the due date, reassign it. Changes are stored in PostgreSQL | One sample user in one sample workspace. No way to complete or delete a task, or to edit a document |
| macOS app | A native window around the same UI, connected to the local demo server | Signing for distribution, connecting to any other server |
| Server | The database schema, its constraint tests, and the single write path every change goes through | Sign-in, permissions, GraphQL, live sync, the background worker |
| Design system | Design tokens, automated checks and 20 components | The accessibility review by a person, the Figma plugin, and an app that uses it. The demo UI is an older prototype with its own styles |

## Quick start

### Requirements

| To do this | You need |
|---|---|
| Run the demo | Go 1.25 or later, Node.js 24 or later, pnpm (the repo pins 11.4.0), Docker with Compose, `make` |
| Run all checks | The above, plus Python 3 (standard library only) and the Playwright browsers. See [Checks](#checks) |
| Build the macOS app | A Mac with Xcode Command Line Tools that include Swift 6, Node.js 24 or later, pnpm |

### Run the demo

```sh
git clone https://github.com/oyobbeb/pace.git
cd pace
cp .env.example .env
make demo
```

`make demo` starts PostgreSQL 17 in Docker, builds the web UI, applies the migrations, adds the sample team and serves everything at http://127.0.0.1:8080. Open that address in a browser, or use the [macOS app](#macos-app).

The demo acts as a single sample user and has no sign-in. It listens on the loopback address only, and rejects requests with any other host name or from another origin.

### Things to try

The sample channel is about improving a sign-up screen. You are 서윤. Your teammate 지우 is on time off from the day you first start the demo until five days later.

1. Under a message, click **업무로 만들기** ("Make a task"). A side panel opens next to the conversation, with the title filled in from the message.
2. Choose 지우 as the assignee and keep today as the due date. PACE warns that the due date overlaps their time off. It is a warning, so you can still save.
3. Click **업무 만들기** ("Create task"). The task detail shows the original message and the linked document.
4. Change the assignee or the due date and click **변경 저장** ("Save changes").
5. Reload the page. Open the task again from **업무** ("Tasks") in the sidebar, or from the message. The source, document and assignee are still there.

You can also send messages, and click a person in the sidebar to add, change or delete their time off. To start over with fresh sample data, run `make db-reset` and then `make demo`. This deletes everything in the local database.

### macOS app

```sh
make desktop
```

This builds `desktop/dist/Pace.app` and a disk image, `desktop/dist/Pace-macOS-<arch>.dmg`, for the CPU of the Mac you build on. Open the DMG, drag Pace to Applications, and run it while `make demo` is running.

- The app is Swift (AppKit) around the system web view, WKWebView. It runs on macOS 13.3 or later.
- The UI and the Pretendard font are bundled, so the app loads no web page or font from the network. Data comes from the demo server, always at `127.0.0.1:8080`.
- The build is ad-hoc signed and not notarized.

## How it is built

```
server/     Go
  cmd/pace/             one binary, several modes: demo | serve | migrate | worker
  internal/
    command/            the only path for product writes (command.Run)
    handoff/            the demo's four commands and its read query
    store/              PostgreSQL access and the migration runner
    api/                HTTP server. api/rest/ has the health check and the demo API
    arch/               a test that keeps writes inside command.Run
    config/             environment variables
  db/migrations/        ordered SQL files, embedded in the binary
  graphql/              draft of the GraphQL schema. Nothing serves or reads it yet
  sync/                 draft of the WebSocket message schema. Not implemented yet

apps/
  web/                  React + TypeScript + Vite. The demo UI, in the browser and in the macOS app

packages/
  tokens/               design tokens (@pace/tokens). JSON in src/ is the source
  ui/                   React components (@pace/ui), Storybook and browser tests

desktop/                Swift app, icon and DMG packaging
scripts/                check-raw-values.mjs blocks raw colors, arbitrary values and hand-written backdrop-filter
docs/                   design doc (specs/) and implementation plans (plans/)
```

`apps/` and `packages/` form one pnpm workspace. A Rust collaboration engine may be added later under `crates/`, with its `Cargo.toml` inside that folder.

The API contracts belong to the server, in `server/graphql/`, and not to a neutral top-level folder.

### One path for every write

Every product write goes through `command.Run` in [`server/internal/command/runner.go`](server/internal/command/runner.go). Today that means the four demo commands. GraphQL mutations, the worker and AI tools are meant to use the same path. The runner owns locking, idempotency, sync order and the outbox. A command supplies only its handler.

```
begin transaction
1. workspace_acl_state      FOR SHARE
2. workspace_sync_heads     FOR UPDATE   ties sequence numbers to commit order
3. command_receipts         same command ID? return the stored result
4. expected versions        reject the write if someone else changed the target
5. handler                  domain rules and typed writes
6. sync_changes, activities, outbox_events, command_receipts
commit
```

- Retrying a command with the same ID returns the same result. The same ID with different content is an error.
- Query functions exist only on an open transaction (`store.Tx`). A test in `server/internal/arch/` fails if code outside `command` and `store` begins one.
- The outbox is written but nothing consumes it yet. `pace worker` exits with an error.

## Developing

### Server and web

```sh
cp .env.example .env      # once
make demo                 # server, API and built UI on http://127.0.0.1:8080
make dev-web              # in another terminal: Vite with hot reload on http://localhost:5173
```

The Vite server forwards `/api` to port 8080, so it needs `make demo`. `make dev-server` runs `pace serve` instead, which uses the same port and currently answers only `GET /healthz`. That endpoint checks the database connection too. `pace serve` and `pace migrate` never create demo data.

`make build` builds the web UI and then `server/bin/pace`. The UI is not embedded in the binary: `pace demo` reads `../apps/web/dist`, so run it from `server/`.

If the project gets a new name, `make rename MODULE=github.com/<org>/<name>` rewrites the Go module path. It uses the macOS version of `sed`.

### Configuration

`make` reads `.env`. The program itself reads only environment variables.

| Variable | Value in `.env.example` | Used for |
|---|---|---|
| `DATABASE_URL` | `postgres://pace:pace@localhost:5433/pace?sslmode=disable` | Required in every mode |
| `POSTGRES_PORT`, `POSTGRES_PASSWORD` | `5433`, `pace` | The Docker database. Keep them in step with `DATABASE_URL` |
| `HTTP_ADDR` | `:8080` | `pace serve`. The demo ignores it |
| `SECRET_KEY` | a development value | Meant for signing sessions. Nothing uses it yet |
| `PACE_DEMO_PORT` | not set | Moves the demo to another port. The macOS app and the Vite proxy still expect 8080 |

### Database and migrations

| Command | What it does |
|---|---|
| `make db-up` | Starts PostgreSQL 17 and waits until it is ready |
| `make migrate` | Starts the database, applies new migrations, then runs the 17 constraint tests |
| `make db-down` | Stops the database. The data stays in its Docker volume |
| `make db-reset` | Deletes the volume and starts an empty database |

Migrations are the SQL files in `server/db/migrations/`, applied once each in file name order, each in its own transaction. Applied files are recorded in `schema_migrations`.

The constraint tests ([`server/db/constraints_test.sh`](server/db/constraints_test.sh)) check that the schema itself refuses bad data. They run `001_m0.sql` in a throwaway database, so they leave your data alone. If one fails, `make migrate` fails, but the migrations are already applied by then.

| Group | Tests | What they check |
|---|---|---|
| Workspace isolation | 4 | You cannot link a resource, member, task state or conversation from where it does not belong, such as another workspace |
| Resource identity | 4 | A task cannot take over the identity of another kind of resource, and a resource without its subtype row cannot be committed |
| Idempotency | 4 | Retrying the same command ID adds nothing, a different payload is an error, and message IDs and sequence numbers cannot repeat |
| Relations and sources | 4 | A task made from a message keeps the message's access scope. No duplicate links and no links to itself. A deleted link can be made again |
| Deletion | 1 | A message used as the source of a task cannot be physically deleted |

## Design system

The dependency direction is tokens ← UI ← apps, and lint enforces it. The [design doc](docs/specs/2026-12-25-design-system-design.md) explains the decisions. [AGENTS.md](AGENTS.md) has the short list of rules.

**Tokens.** The source is JSON in the DTCG (Design Tokens Community Group) format, in `packages/tokens/src/`, with light and dark files for color and effects. `build.mjs` turns it into CSS variables, glass classes and a Tailwind theme that removes Tailwind's default colors, text sizes, radii and shadows. The output in `packages/tokens/generated/` is not committed. `pnpm install` creates it. After you edit a source file, rebuild with `pnpm --filter @pace/tokens build`.

**Components.** `packages/ui` builds on Base UI for behavior and Tailwind for styling. Each component has its own import path, such as `@pace/ui/button`, and is used as TypeScript source with no build step. Components take no `className` or `style`, so apps cannot repaint them. There are 20:

| For | Components |
|---|---|
| Pressing | Button, IconButton, Menu |
| Typing and choosing | Field, TextField, Textarea, Select, Checkbox, Switch |
| Opening something | Popover, Dialog, Toast, Tooltip |
| Moving between views | Tabs |
| Showing | Avatar, Badge, Icon, Kbd, Spinner, Skeleton |

All are marked `experimental` until a person has gone through the [accessibility review](docs/accessibility-review.md). The story `Foundations/Overview` shows them on one page.

**Storybook.** A component's story file is its documentation, its test and its screenshot. It must say what the component is for, when not to use it and which keys work, or the tests fail.

```sh
pnpm install
pnpm --filter @pace/ui storybook    # http://localhost:6006
```

**Contrast.** Text needs 4.5:1. Icons, control borders and focus rings need 3:1. `pnpm --filter @pace/tokens check` tests every color pair listed in `packages/tokens/src/rules.json` in both themes. For floating glass, it checks the allowed text and icon colors against all 256³ possible colors behind the surface.

**Glass.** Floating surfaces such as menus are translucent. Content such as lists, documents and chat stays on opaque surfaces. Glass turns solid when the user asks for less transparency or more contrast, in forced-colors mode, when the app turns it off, and where the browser cannot blur the background. There is also a switch for the macOS app on macOS 14 and earlier, where we have not confirmed that glass renders correctly.

**Screenshots.** Every story has a baseline image in light and dark, in `packages/ui/tests/__screenshots__/`. They are taken in Chromium in a pinned Linux container, so a Mac and CI draw the same picture. If you change how something looks on purpose, run `make screenshots`, look at the changed images and commit them with the change.

The target browsers are Safari 16.4, Chrome 111 and Firefox 128 or later. The tests run in current Chromium and WebKit builds, not in those oldest versions.

## Checks

Set up once:

```sh
cp .env.example .env
pnpm install
pnpm --filter @pace/ui exec playwright install --only-shell chromium webkit
make migrate              # again after you recreate the database
```

Then run `make check`. All browsers run headless, so no window opens.

| Command | What it checks | Docker | In CI |
|---|---|---|---|
| `make check` | `check-server`, `check-ui` and `check-violations` together | yes | as separate jobs |
| `make check-server` | Go formatting, `go vet` and Go tests against a real database: retries, locking and sequence order, the demo API | yes | yes |
| `make check-ui` | Token tests and contrast, lint, raw values, types, all stories in Chromium and WebKit in light and dark (accessibility, keyboard, text size), glass turning solid, and what needs a real mouse or a clock | no | yes |
| `make check-violations` | Breaks each design system rule on purpose and confirms that the right check catches it | no | yes |
| `make screenshots-check` | Compares every story with its baseline image | yes | yes |
| `make migrate` | The 17 constraint tests, after applying migrations | yes | yes |

`make check` does not include the screenshots. `make test` runs only the Go tests. The Go tests use the database in `DATABASE_URL` and leave test workspaces in it. Without a database URL, a plain `go test` skips the database tests instead of failing.

[CI](.github/workflows/check.yml) runs on every push and pull request, in three jobs:

- **server:** `make migrate`, then `make check-server`
- **ui:** `make check-ui`, then `make check-violations`
- **screenshots:** `make screenshots-check`. If it fails, the image differences are uploaded as an artifact

`make help` lists every command.

## Roadmap

**Multi-user mode.** The first milestone, M0, has eight steps in this order. The first two are done.

1. ~~Migrations and constraint tests~~
2. ~~`command.Run` and command receipts~~
3. Contract round trip: generate code from the GraphQL and WebSocket schemas, and find out whether Ent can express three-column composite foreign keys
4. Sign-in and spaces: create workspaces, projects and channels
5. Messages: send and edit
6. Tasks: create from a message, update
7. Revoking access
8. Recovery: lost connections, expired worker leases, stale sync cursors

**Design system.** The 20 components are built. Next are their accessibility review, and a Figma plugin that syncs color and size tokens both ways. After that comes a new app shell, which replaces the prototype in `apps/web`.

## Read more

- [Design system design](docs/specs/2026-12-25-design-system-design.md): goals, token structure, glass, component rules, checks and open questions
- Implementation plans: [the tokens, the checks, `Button` and `Menu`](docs/plans/2026-12-25-design-system-foundation.md), and [the other 18 components](docs/plans/2026-12-26-design-system-components.md)
- [Accessibility review](docs/accessibility-review.md): what a person still has to check in each component, and the known gaps
- [AGENTS.md](AGENTS.md): working rules for people and coding agents, including how to add or retire a component

## License

PACE is licensed under [Apache-2.0](LICENSE). The bundled font, Pretendard, is licensed under the [SIL Open Font License 1.1](packages/ui/src/fonts/Pretendard.txt).
