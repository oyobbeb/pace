// Package arch 는 코드가 아니라 구조를 검사한다.
// "모든 업무 쓰기는 command.Run 을 지난다"는 규칙은 Go 타입으로 강제할 수 없다.
// 대신 어길 때 빌드가 빨개지게 만든다.
package arch_test

import (
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
)

// store.DB.Begin 을 부를 수 있는 곳은 두 군데뿐이다.
//   - internal/command : 러너 본체
//   - internal/store   : 정의한 자리
//   - *_test.go        : 테스트는 시드를 넣어야 한다
//
// 다른 곳에서 부르면 잠금 순서·멱등성·Outbox 기록을 통째로 건너뛰게 된다.
var allowed = []string{
	filepath.Join("internal", "command"),
	filepath.Join("internal", "store"),
}

var beginCall = regexp.MustCompile(`\.Begin\(ctx`)

func TestBegin은_command_밖에서_호출되지_않는다(t *testing.T) {
	root := serverRoot(t)

	var offenders []string
	err := filepath.WalkDir(root, func(path string, d os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		if d.IsDir() {
			if d.Name() == "bin" || strings.HasPrefix(d.Name(), ".") {
				return filepath.SkipDir
			}
			return nil
		}
		if !strings.HasSuffix(path, ".go") || strings.HasSuffix(path, "_test.go") {
			return nil
		}

		rel, _ := filepath.Rel(root, path)
		for _, ok := range allowed {
			if strings.HasPrefix(rel, ok) {
				return nil
			}
		}

		body, err := os.ReadFile(path)
		if err != nil {
			return err
		}
		if beginCall.Match(body) {
			offenders = append(offenders, rel)
		}
		return nil
	})
	if err != nil {
		t.Fatalf("탐색: %v", err)
	}

	if len(offenders) > 0 {
		t.Errorf("store 트랜잭션을 command 밖에서 열고 있다:\n  %s\n\n"+
			"업무 쓰기는 command.Run 을 통해야 한다. 조회만 필요하면 조회 전용 경로를 쓰라.",
			strings.Join(offenders, "\n  "))
	}
}

func serverRoot(t *testing.T) string {
	t.Helper()
	dir, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	for range 6 {
		if _, err := os.Stat(filepath.Join(dir, "go.mod")); err == nil {
			return dir
		}
		dir = filepath.Dir(dir)
	}
	t.Fatal("go.mod 를 찾지 못했다")
	return ""
}
