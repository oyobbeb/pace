package api

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"slices"
	"testing"
	"testing/fstest"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/oyobbeb/pace/db"
	"github.com/oyobbeb/pace/internal/handoff"
	"github.com/oyobbeb/pace/internal/store"
)

const demoHost = "127.0.0.1:8080"

func TestHandoffOnlyInLocalDemo(t *testing.T) {
	assets := fstest.MapFS{"index.html": &fstest.MapFile{Data: []byte("PACE")}}
	demo := NewDemo(demoHost, nil, assets).http.Handler
	normal := New(demoHost, nil).http.Handler
	for _, tc := range []struct {
		name, method, host, path, origin string
		handler                          http.Handler
		status                           int
	}{
		{"local page", "GET", demoHost, "/", "", demo, 200},
		{"foreign host", "GET", "example.org", "/api/handoff", "", demo, 403},
		{"foreign origin", "POST", demoHost, "/api/handoff/sendMessage", "https://example.org", demo, 403},
		{"normal server", "GET", demoHost, "/api/handoff", "", normal, 404},
	} {
		t.Run(tc.name, func(t *testing.T) {
			r := httptest.NewRequest(tc.method, tc.path, nil)
			r.Host = tc.host
			if tc.origin != "" {
				r.Header.Set("Origin", tc.origin)
			}
			w := httptest.NewRecorder()
			tc.handler.ServeHTTP(w, r)
			if w.Code != tc.status {
				t.Fatalf("got %d, want %d: %s", w.Code, tc.status, w.Body)
			}
		})
	}
}

// Use a fresh search_path so demo setup can be exercised repeatedly on the same test database.
func isolatedHandoffDB(t *testing.T) string {
	t.Helper()
	raw := os.Getenv("PACE_TEST_DATABASE_URL")
	if raw == "" {
		t.Skip("set PACE_TEST_DATABASE_URL to run PostgreSQL handoff tests")
	}
	conn, err := pgx.Connect(t.Context(), raw)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = conn.Close(context.Background()) })
	schema := "handoff_" + uuid.NewString()
	identifier := pgx.Identifier{schema}.Sanitize()
	if _, err := conn.Exec(t.Context(), "create schema "+identifier); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := conn.Exec(context.Background(), "drop schema "+identifier+" cascade"); err != nil {
			t.Error(err)
		}
	})
	u, err := url.Parse(raw)
	if err != nil {
		t.Fatal(err)
	}
	q := u.Query()
	q.Set("search_path", identifier)
	u.RawQuery = q.Encode()
	if _, err := store.Migrate(t.Context(), u.String(), db.Migrations, "migrations"); err != nil {
		t.Fatal(err)
	}
	return u.String()
}

func openHandoffDemo(t *testing.T, databaseURL string) http.Handler {
	t.Helper()
	database, err := store.Open(t.Context(), databaseURL)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(database.Close)
	if err := handoff.Setup(t.Context(), database); err != nil {
		t.Fatal(err)
	}
	return NewDemo(demoHost, database, fstest.MapFS{}).http.Handler
}

func handoffRequest(handler http.Handler, method, path string, payload []byte) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, path, bytes.NewReader(payload))
	r.Host = demoHost
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	handler.ServeHTTP(w, r)
	return w
}

func readBoard(t *testing.T, handler http.Handler) handoff.Board {
	t.Helper()
	w := handoffRequest(handler, "GET", "/api/handoff", nil)
	var board handoff.Board
	if w.Code != http.StatusOK {
		t.Fatalf("read board: %d %s", w.Code, w.Body)
	}
	if err := json.Unmarshal(w.Body.Bytes(), &board); err != nil {
		t.Fatal(err)
	}
	return board
}

type handoffResult struct {
	ID      string `json:"id"`
	Version int64  `json:"version"`
}

func sendHandoff(t *testing.T, handler http.Handler, op string, payload map[string]any, want int) handoffResult {
	t.Helper()
	data, err := json.Marshal(payload)
	if err != nil {
		t.Fatal(err)
	}
	w := handoffRequest(handler, "POST", "/api/handoff/"+op, data)
	if w.Code != want {
		t.Fatalf("%s: got %d, want %d: %s", op, w.Code, want, w.Body)
	}
	var result handoffResult
	if want == http.StatusOK {
		if err := json.Unmarshal(w.Body.Bytes(), &result); err != nil || result.ID == "" {
			t.Fatalf("%s response: %s (%v)", op, w.Body, err)
		}
	}
	return result
}

func TestHandoffFromMessageSurvivesRestart(t *testing.T) {
	databaseURL := isolatedHandoffDB(t)
	handler := openHandoffDemo(t, databaseURL)
	seed := readBoard(t, handler)
	if len(seed.Members) < 2 || seed.Workspace == "" || seed.Document.Title == "" || seed.Document.Body == "" {
		t.Fatal("demo has no members, workspace, or reference document")
	}
	owner, next := seed.Members[0], seed.Members[1]
	message := sendHandoff(t, handler, "sendMessage", map[string]any{"commandId": uuid.NewString(), "body": "가입 화면 설명을 줄이기로 했어요."}, 200)
	leave := map[string]any{"commandId": uuid.NewString(), "assigneeId": owner.ID, "awayFrom": "2030-02-11", "awayUntil": "2030-02-14"}
	sendHandoff(t, handler, "setLeave", leave, 200)
	create := map[string]any{"commandId": uuid.NewString(), "messageId": message.ID, "assigneeId": owner.ID, "dueDate": "2030-02-12", "title": "가입 설명 수정"}
	task := sendHandoff(t, handler, "createTask", create, 200)
	if got := sendHandoff(t, handler, "createTask", create, 200); got != task {
		t.Fatalf("retry returned %v, first creation returned %v", got, task)
	}
	create["title"] = "다른 요청"
	sendHandoff(t, handler, "createTask", create, 409)
	change := map[string]any{"commandId": uuid.NewString(), "taskId": task.ID, "assigneeId": next.ID, "version": task.Version, "dueDate": "2030-02-13"}
	reassigned := sendHandoff(t, handler, "reassignTask", change, 200)
	if reassigned.ID != task.ID || reassigned.Version <= task.Version {
		t.Fatalf("reassignment returned %v after %v", reassigned, task)
	}
	change["commandId"], change["assigneeId"] = uuid.NewString(), owner.ID
	sendHandoff(t, handler, "reassignTask", change, 409)
	leave["commandId"], leave["awayUntil"] = uuid.NewString(), "2030-02-01"
	sendHandoff(t, handler, "setLeave", leave, 400)

	restarted := openHandoffDemo(t, databaseURL)
	board := readBoard(t, restarted)
	if len(board.Tasks) != len(seed.Tasks)+1 || len(board.Messages) != len(seed.Messages)+1 {
		t.Fatal("restart, retry, or failed command changed the number of tasks/messages")
	}
	if !slices.ContainsFunc(board.Tasks, func(item handoff.Task) bool {
		return item.ID == task.ID && item.MessageID == message.ID && item.AssigneeID == next.ID && item.DueDate == "2030-02-13" && item.Title == "가입 설명 수정" && item.Version == reassigned.Version
	}) {
		t.Fatalf("missing reassigned task: %+v", board.Tasks)
	}
	if !slices.ContainsFunc(board.Messages, func(item handoff.Message) bool {
		return item.ID == message.ID && item.Body == "가입 화면 설명을 줄이기로 했어요." && item.Author != ""
	}) || board.Document != seed.Document {
		t.Fatal("original discussion or reference document was lost")
	}
	if !slices.ContainsFunc(board.Members, func(item handoff.Member) bool {
		return item.ID == owner.ID && item.AwayFrom == "2030-02-11" && item.AwayUntil == "2030-02-14"
	}) {
		t.Fatal("saved leave dates changed")
	}
	leave["commandId"], leave["awayFrom"], leave["awayUntil"] = uuid.NewString(), "", ""
	sendHandoff(t, restarted, "setLeave", leave, 200)
	if !slices.ContainsFunc(readBoard(t, restarted).Members, func(item handoff.Member) bool {
		return item.ID == owner.ID && item.AwayFrom == "" && item.AwayUntil == ""
	}) {
		t.Fatal("clearing leave failed")
	}
}

func TestHandoffConcurrentRetrySendsOneMessage(t *testing.T) {
	handler := openHandoffDemo(t, isolatedHandoffDB(t))
	before := readBoard(t, handler)
	payload, err := json.Marshal(map[string]string{"commandId": uuid.NewString(), "body": "동시에 재시도한 논의"})
	if err != nil {
		t.Fatal(err)
	}
	const copies = 6
	responses := make(chan *httptest.ResponseRecorder, copies)
	start := make(chan struct{})
	for range copies {
		go func() {
			<-start
			responses <- handoffRequest(handler, "POST", "/api/handoff/sendMessage", payload)
		}()
	}
	close(start)
	var id string
	for range copies {
		w := <-responses
		var result handoffResult
		if w.Code != http.StatusOK || json.Unmarshal(w.Body.Bytes(), &result) != nil || result.ID == "" {
			t.Fatalf("retry: %d %s", w.Code, w.Body)
		}
		if id != "" && id != result.ID {
			t.Fatalf("retry created %s and %s", id, result.ID)
		}
		id = result.ID
	}
	after := readBoard(t, handler)
	if len(after.Messages) != len(before.Messages)+1 || !slices.ContainsFunc(after.Messages, func(m handoff.Message) bool { return m.ID == id && m.Body == "동시에 재시도한 논의" }) {
		t.Fatal("concurrent retries did not persist one message")
	}
}
