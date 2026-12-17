// B-Board 단독 실행판 (Windows) — 이 PC 안에서만 도는 작은 서버 + Edge 앱 창
//
//	BBoard.exe              내 보드 목록 열기
//	BBoard.exe 파일.bboard  그 파일 열기 (탐색기에서 두 번 클릭)
//	BBoard.exe --uninstall  지우기 (설정 › 앱 에서 부름)
//
// 외부 라이브러리 없이 Go 표준 라이브러리 + Windows API(syscall) 만 씀.
package main

import (
	"bytes"
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"mime"
	"net"
	"net/http"
	"os"
	"path"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

const appVersion = "1.0.1"
const basePort = 47811 // 고정 포트 — 보드가 저장되는 브라우저 저장 공간이 주소(포트)별이라 늘 같아야 함

//go:embed web
var webFS embed.FS

type runInfo struct {
	Port   int    `json:"port"`
	Secret string `json:"secret"`
	Pid    int    `json:"pid"`
}

var (
	token   string
	port    int
	dataDir string
	mu      sync.Mutex
	opened  = map[string]string{}    // 열기 키 → 파일 경로
	wins    = map[string]time.Time{} // 창 → 마지막 신호
	seen    bool
	emptyAt time.Time
)

func main() {
	dataDir = appDataDir()
	os.MkdirAll(dataDir, 0o700)
	args := os.Args[1:]
	if len(args) > 0 && args[0] == "--uninstall" {
		uninstall()
		return
	}
	file := ""
	for _, a := range args {
		if !strings.HasPrefix(a, "--") {
			if p, err := filepath.Abs(a); err == nil {
				file = p
			}
		}
	}
	// 이미 켜져 있으면 그 프로그램에게 넘기고 끝 (창만 하나 더 열림)
	if handoff(file) {
		return
	}
	if err := serve(file); err != nil {
		showError("B-Board 를 시작하지 못했습니다.\n\n" + err.Error())
	}
}

func randHex(n int) string {
	b := make([]byte, n)
	rand.Read(b)
	return hex.EncodeToString(b)
}

func runFile() string { return filepath.Join(dataDir, "run.json") }

func handoff(file string) bool {
	b, err := os.ReadFile(runFile())
	if err != nil {
		return false
	}
	var ri runInfo
	if json.Unmarshal(b, &ri) != nil || ri.Port == 0 {
		return false
	}
	body, _ := json.Marshal(map[string]string{"path": file})
	req, _ := http.NewRequest("POST", fmt.Sprintf("http://127.0.0.1:%d/api/remote-open", ri.Port), bytes.NewReader(body))
	req.Header.Set("X-BB-Token", ri.Secret)
	req.Header.Set("Content-Type", "application/json")
	cl := &http.Client{Timeout: 3 * time.Second}
	r, err := cl.Do(req)
	if err != nil {
		return false
	}
	r.Body.Close()
	return r.StatusCode == 200
}

func serve(file string) error {
	token = randHex(16)
	var ln net.Listener
	var err error
	for p := basePort; p < basePort+20; p++ {
		ln, err = net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", p))
		if err == nil {
			port = p
			break
		}
	}
	if ln == nil {
		return err
	}
	ri, _ := json.Marshal(runInfo{Port: port, Secret: token, Pid: os.Getpid()})
	os.WriteFile(runFile(), ri, 0o600)
	defer os.Remove(runFile())

	srv := &http.Server{Handler: handler(), ReadHeaderTimeout: 10 * time.Second}
	go watchdog(srv)
	openWindow(urlFor(file))
	if err := srv.Serve(ln); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}

func urlFor(file string) string {
	u := fmt.Sprintf("http://127.0.0.1:%d/", port)
	if file != "" {
		k := randHex(8)
		mu.Lock()
		opened[k] = file
		mu.Unlock()
		u += "?open=" + k
	}
	return u
}

// 창이 모두 닫히면 끝냄 (창은 5초마다 신호, 숨긴 창은 브라우저가 1분에 한 번으로 늦춤)
func watchdog(srv *http.Server) {
	start := time.Now()
	for range time.Tick(2 * time.Second) {
		mu.Lock()
		now := time.Now()
		for w, t := range wins {
			if now.Sub(t) > 150*time.Second {
				delete(wins, w)
			}
		}
		n := len(wins)
		if n > 0 {
			emptyAt = time.Time{}
		} else if emptyAt.IsZero() {
			emptyAt = now
		}
		quit := (seen && n == 0 && now.Sub(emptyAt) > 6*time.Second) || (!seen && now.Sub(start) > 90*time.Second)
		mu.Unlock()
		if quit {
			os.Remove(runFile())
			srv.Close()
			return
		}
	}
}

func handler() http.Handler {
	sub, _ := fs.Sub(webFS, "web")
	files := http.FileServer(http.FS(sub))
	mux := http.NewServeMux()
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/" || r.URL.Path == "/index.html" {
			b, _ := fs.ReadFile(sub, "index.html")
			b = bytes.Replace(b, []byte(`<meta name="bb-token" content="">`), []byte(`<meta name="bb-token" content="`+token+`">`), 1)
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Cache-Control", "no-store")
			w.Write(b)
			return
		}
		if t := mime.TypeByExtension(path.Ext(r.URL.Path)); t == "" && strings.HasSuffix(r.URL.Path, ".webmanifest") {
			w.Header().Set("Content-Type", "application/manifest+json")
		} else if strings.HasSuffix(r.URL.Path, ".js") {
			w.Header().Set("Content-Type", "text/javascript; charset=utf-8") // Windows 레지스트리의 잘못된 형식 무시
		} else if strings.HasSuffix(r.URL.Path, ".css") {
			w.Header().Set("Content-Type", "text/css; charset=utf-8")
		}
		w.Header().Set("Cache-Control", "no-cache")
		files.ServeHTTP(w, r)
	})
	mux.HandleFunc("/api/", apiHandler)
	return guard(mux)
}

// 이 PC 의 다른 웹 사이트가 몰래 부르지 못하게: 주소(Host) 확인 + /api 는 비밀 값 필요
func guard(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		host := r.Host
		if host != fmt.Sprintf("127.0.0.1:%d", port) && host != fmt.Sprintf("localhost:%d", port) {
			http.Error(w, "forbidden", 403)
			return
		}
		if o := r.Header.Get("Origin"); o != "" && o != "http://"+host {
			http.Error(w, "forbidden", 403)
			return
		}
		if strings.HasPrefix(r.URL.Path, "/api/") {
			t := r.Header.Get("X-BB-Token")
			if r.URL.Path == "/api/bye" {
				t = r.URL.Query().Get("t")
			}
			if t == "" || t != token {
				http.Error(w, "forbidden", 403)
				return
			}
		}
		h.ServeHTTP(w, r)
	})
}

func jsonOut(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(v)
}

func okPath(p string) bool {
	if p == "" || !filepath.IsAbs(p) {
		return false
	}
	e := strings.ToLower(filepath.Ext(p))
	return e == ".bboard" || e == ".json"
}

func apiHandler(w http.ResponseWriter, r *http.Request) {
	name := strings.TrimPrefix(r.URL.Path, "/api/")
	win := r.Header.Get("X-BB-Win")
	if win == "" {
		win = r.URL.Query().Get("w")
	}
	switch name {
	case "ping":
		mu.Lock()
		wins[win] = time.Now()
		seen = true
		mu.Unlock()
		w.WriteHeader(204)
	case "bye":
		mu.Lock()
		delete(wins, win)
		mu.Unlock()
		w.WriteHeader(204)
	case "remote-open":
		var b struct{ Path string }
		json.NewDecoder(io.LimitReader(r.Body, 1<<16)).Decode(&b)
		openWindow(urlFor(b.Path))
		jsonOut(w, map[string]bool{"ok": true})
	case "opened":
		mu.Lock()
		p := opened[r.URL.Query().Get("k")]
		mu.Unlock()
		if p == "" {
			http.Error(w, "열 파일을 찾지 못했습니다.", 404)
			return
		}
		jsonOut(w, map[string]string{"path": p})
	case "read":
		p := r.URL.Query().Get("p")
		if !okPath(p) {
			http.Error(w, "열 수 없는 파일입니다.", 400)
			return
		}
		f, err := os.Open(p)
		if err != nil {
			http.Error(w, "파일을 열지 못했습니다: "+err.Error(), 404)
			return
		}
		defer f.Close()
		w.Header().Set("Content-Type", "application/octet-stream")
		io.Copy(w, f)
	case "save":
		p := r.URL.Query().Get("p")
		if !okPath(p) || r.Method != "POST" {
			http.Error(w, "저장할 수 없는 위치입니다.", 400)
			return
		}
		if err := atomicWrite(p, r.Body); err != nil {
			http.Error(w, "저장하지 못했습니다: "+err.Error(), 500)
			return
		}
		jsonOut(w, map[string]any{"ok": true, "path": p})
	case "dialog/save":
		var b struct{ Name, Dir string }
		json.NewDecoder(io.LimitReader(r.Body, 1<<16)).Decode(&b)
		dir := ""
		if b.Dir != "" {
			dir = filepath.Dir(b.Dir)
		}
		p := saveDialog(b.Name, dir)
		if p != "" && !strings.EqualFold(filepath.Ext(p), ".bboard") {
			p += ".bboard"
		}
		jsonOut(w, map[string]string{"path": p})
	case "dialog/open":
		jsonOut(w, map[string]string{"path": openDialog()})
	default:
		http.Error(w, "not found", 404)
	}
}

func atomicWrite(p string, src io.Reader) error {
	dir := filepath.Dir(p)
	tmp, err := os.CreateTemp(dir, ".bboard-*.tmp")
	if err != nil {
		return err
	}
	_, err = io.Copy(tmp, src)
	if cerr := tmp.Close(); err == nil {
		err = cerr
	}
	if err != nil {
		os.Remove(tmp.Name())
		return err
	}
	if err := os.Rename(tmp.Name(), p); err != nil {
		os.Remove(tmp.Name())
		return err
	}
	return nil
}
