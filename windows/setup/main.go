//go:build windows

// BBoard_Setup.exe — B-Board 설치 (관리자 권한 필요 없음, 이 사용자에게만)
//
//	설치 위치  %LOCALAPPDATA%\Programs\B-Board\BBoard.exe
//	바로가기   바탕화면 · 시작 메뉴 "B-Board" (빨간 B 아이콘)
//	확장자     .bboard 두 번 클릭 → B-Board
//	지우기     설정 › 앱 › B-Board › 제거
package main

import (
	_ "embed"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"unsafe"
)

//go:embed BBoard.exe
var appExe []byte

//go:embed bboard.ico
var appIco []byte

const version = "1.0.1"

var (
	user32   = syscall.NewLazyDLL("user32.dll")
	advapi32 = syscall.NewLazyDLL("advapi32.dll")
	shell32  = syscall.NewLazyDLL("shell32.dll")

	pMessageBox     = user32.NewProc("MessageBoxW")
	pRegCreateKeyEx = advapi32.NewProc("RegCreateKeyExW")
	pRegSetValueEx  = advapi32.NewProc("RegSetValueExW")
	pRegCloseKey    = advapi32.NewProc("RegCloseKey")
	pSHChangeNotify = shell32.NewProc("SHChangeNotify")
)

func u16(s string) *uint16 { p, _ := syscall.UTF16PtrFromString(s); return p }

func msg(t string, f uintptr) int {
	r, _, _ := pMessageBox.Call(0, uintptr(unsafe.Pointer(u16(t))), uintptr(unsafe.Pointer(u16("B-Board 설치"))), f|0x10000)
	return int(r)
}

const hkcu = 0x80000001

func regSet(key, name string, val any) error {
	var h syscall.Handle
	r, _, _ := pRegCreateKeyEx.Call(hkcu, uintptr(unsafe.Pointer(u16(key))), 0, 0, 0, 0x20006 /*KEY_WRITE*/, 0, uintptr(unsafe.Pointer(&h)), 0)
	if r != 0 {
		return syscall.Errno(r)
	}
	defer pRegCloseKey.Call(uintptr(h))
	var np uintptr
	if name != "" {
		np = uintptr(unsafe.Pointer(u16(name)))
	}
	switch v := val.(type) {
	case string:
		d, _ := syscall.UTF16FromString(v)
		r, _, _ = pRegSetValueEx.Call(uintptr(h), np, 0, 1 /*REG_SZ*/, uintptr(unsafe.Pointer(&d[0])), uintptr(len(d)*2))
	case uint32:
		r, _, _ = pRegSetValueEx.Call(uintptr(h), np, 0, 4 /*REG_DWORD*/, uintptr(unsafe.Pointer(&v)), 4)
	}
	if r != 0 {
		return syscall.Errno(r)
	}
	return nil
}

func hidden(c *exec.Cmd) *exec.Cmd {
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	return c
}

func shortcut(lnk, target, ico string) {
	q := func(s string) string { return "'" + strings.ReplaceAll(s, "'", "''") + "'" }
	ps := "$s=(New-Object -ComObject WScript.Shell).CreateShortcut(" + q(lnk) + ");$s.TargetPath=" + q(target) +
		";$s.IconLocation=" + q(ico+",0") + ";$s.WorkingDirectory=" + q(filepath.Dir(target)) + ";$s.Description='B-Board';$s.Save()"
	hidden(exec.Command("powershell", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", ps)).Run()
}

func desktopDir() string {
	b, err := hidden(exec.Command("powershell", "-NoProfile", "-NonInteractive", "-Command", "[Environment]::GetFolderPath('Desktop')")).Output()
	if d := strings.TrimSpace(string(b)); err == nil && d != "" {
		return d
	}
	h, _ := os.UserHomeDir()
	return filepath.Join(h, "Desktop")
}

func main() {
	la := os.Getenv("LOCALAPPDATA")
	if la == "" {
		msg("설치할 폴더(LOCALAPPDATA)를 찾지 못했습니다.", 0x10)
		return
	}
	if msg("B-Board "+version+" 을(를) 설치할까요?\n\n· 인터넷 · 사내망 없이 쓰는 개인용 B-Board\n· .bboard 파일을 두 번 누르면 열림\n· 관리자 권한 필요 없음 (이 사용자에게만 설치)", 0x4|0x40) != 6 {
		return
	}
	dir := filepath.Join(la, "Programs", "B-Board")
	exe := filepath.Join(dir, "BBoard.exe")
	ico := filepath.Join(dir, "bboard.ico")
	os.MkdirAll(dir, 0o755)
	if err := os.WriteFile(exe, appExe, 0o755); err != nil {
		msg("B-Board 를 복사하지 못했습니다.\n켜져 있는 B-Board 창을 모두 닫고 다시 실행해 주세요.\n\n"+err.Error(), 0x10)
		return
	}
	os.WriteFile(ico, appIco, 0o644)

	cmd := `"` + exe + `" "%1"`
	errs := []error{
		regSet(`Software\Classes\.bboard`, "", "BBoard.File"),
		regSet(`Software\Classes\.bboard`, "Content Type", "application/x-bboard"),
		regSet(`Software\Classes\BBoard.File`, "", "B-Board 보드"),
		regSet(`Software\Classes\BBoard.File\DefaultIcon`, "", ico+",0"),
		regSet(`Software\Classes\BBoard.File\shell\open\command`, "", cmd),
	}
	u := `Software\Microsoft\Windows\CurrentVersion\Uninstall\B-Board`
	errs = append(errs, regSet(u, "DisplayName", "B-Board"), regSet(u, "DisplayVersion", version), regSet(u, "Publisher", "BIRDHAND"),
		regSet(u, "DisplayIcon", ico), regSet(u, "InstallLocation", dir), regSet(u, "UninstallString", `"`+exe+`" --uninstall`),
		regSet(u, "NoModify", uint32(1)), regSet(u, "NoRepair", uint32(1)))
	pSHChangeNotify.Call(0x08000000, 0, 0, 0) // 탐색기에 확장자 연결이 바뀌었다고 알림

	shortcut(filepath.Join(desktopDir(), "B-Board.lnk"), exe, ico)
	if ap := os.Getenv("APPDATA"); ap != "" {
		shortcut(filepath.Join(ap, `Microsoft\Windows\Start Menu\Programs\B-Board.lnk`), exe, ico)
	}
	for _, e := range errs {
		if e != nil {
			msg("설치는 했지만 .bboard 파일 연결 일부를 등록하지 못했습니다: "+e.Error(), 0x30)
			break
		}
	}
	if msg("B-Board 를 설치했습니다.\n\n바탕화면 · 시작 메뉴의 B-Board 로 실행하고, .bboard 파일은 두 번 눌러 엽니다.\n\n지금 실행할까요?", 0x4|0x40) == 6 {
		exec.Command(exe).Start()
	}
}
