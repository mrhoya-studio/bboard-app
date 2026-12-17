//go:build !windows

// 시험용 (리눅스에서 서버 동작만 확인) — 창 · 대화 상자는 환경 변수로 흉내
package main

import (
	"fmt"
	"os"
	"path/filepath"
)

func appDataDir() string {
	if d := os.Getenv("BB_DATA"); d != "" {
		return d
	}
	return filepath.Join(os.TempDir(), "bboard-data")
}
func showError(t string) { fmt.Fprintln(os.Stderr, t) }
func openWindow(url string) {
	fmt.Println("OPEN", url)
	if f := os.Getenv("BB_URLFILE"); f != "" {
		fh, _ := os.OpenFile(f, os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0o600)
		fmt.Fprintln(fh, url)
		fh.Close()
	}
}
func saveDialog(name, dir string) string { return os.Getenv("BB_SAVE_PATH") }
func openDialog() string                 { return os.Getenv("BB_OPEN_PATH") }
func uninstall()                         {}
