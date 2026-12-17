//go:build windows

package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"unicode/utf16"
	"unsafe"
)

var (
	user32   = syscall.NewLazyDLL("user32.dll")
	comdlg32 = syscall.NewLazyDLL("comdlg32.dll")
	shell32  = syscall.NewLazyDLL("shell32.dll")
	advapi32 = syscall.NewLazyDLL("advapi32.dll")

	pMessageBox       = user32.NewProc("MessageBoxW")
	pForeground       = user32.NewProc("GetForegroundWindow")
	pGetSaveFileName  = comdlg32.NewProc("GetSaveFileNameW")
	pGetOpenFileName  = comdlg32.NewProc("GetOpenFileNameW")
	pSHChangeNotify   = shell32.NewProc("SHChangeNotify")
	pRegDeleteTree    = advapi32.NewProc("RegDeleteTreeW")
)

func appDataDir() string {
	if d := os.Getenv("LOCALAPPDATA"); d != "" {
		return filepath.Join(d, "B-Board")
	}
	d, _ := os.UserConfigDir()
	return filepath.Join(d, "B-Board")
}

func u16(s string) *uint16 { p, _ := syscall.UTF16PtrFromString(s); return p }

// NUL 이 섞인 문자열(파일 형식 필터)
func u16z(s string) *uint16 { a := utf16.Encode([]rune(s)); a = append(a, 0, 0); return &a[0] }

const (
	mbOK        = 0x0
	mbYesNo     = 0x4
	mbIconInfo  = 0x40
	mbIconWarn  = 0x30
	mbIconError = 0x10
	idYes       = 6
)

func msgBox(text string, flags uintptr) int {
	r, _, _ := pMessageBox.Call(0, uintptr(unsafe.Pointer(u16(text))), uintptr(unsafe.Pointer(u16("B-Board"))), flags|0x10000 /*MB_SETFOREGROUND*/)
	return int(r)
}
func showError(t string) { msgBox(t, mbOK|mbIconError) }

// ---------------------------------------------------------------- 창 열기 (Edge 앱 창)
func findBrowser() string {
	var cands []string
	for _, env := range []string{"ProgramFiles(x86)", "ProgramFiles", "LOCALAPPDATA"} {
		if b := os.Getenv(env); b != "" {
			cands = append(cands, filepath.Join(b, `Microsoft\Edge\Application\msedge.exe`))
		}
	}
	for _, env := range []string{"ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"} {
		if b := os.Getenv(env); b != "" {
			cands = append(cands, filepath.Join(b, `Google\Chrome\Application\chrome.exe`))
		}
	}
	for _, c := range cands {
		if st, err := os.Stat(c); err == nil && !st.IsDir() {
			return c
		}
	}
	return ""
}

func openWindow(url string) {
	if b := findBrowser(); b != "" {
		cmd := exec.Command(b, "--app="+url, "--user-data-dir="+filepath.Join(dataDir, "Browser"),
			"--no-first-run", "--no-default-browser-check", "--disable-sync", "--window-size=1440,920")
		if cmd.Start() == nil {
			go cmd.Wait()
			return
		}
	}
	exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start() // Edge · Chrome 이 없으면 기본 브라우저
}

// ---------------------------------------------------------------- 파일 고르기 창
type openFileName struct {
	lStructSize       uint32
	hwndOwner         uintptr
	hInstance         uintptr
	lpstrFilter       *uint16
	lpstrCustomFilter *uint16
	nMaxCustFilter    uint32
	nFilterIndex      uint32
	lpstrFile         *uint16
	nMaxFile          uint32
	lpstrFileTitle    *uint16
	nMaxFileTitle     uint32
	lpstrInitialDir   *uint16
	lpstrTitle        *uint16
	Flags             uint32
	nFileOffset       uint16
	nFileExtension    uint16
	lpstrDefExt       *uint16
	lCustData         uintptr
	lpfnHook          uintptr
	lpTemplateName    *uint16
	pvReserved        uintptr
	dwReserved        uint32
	FlagsEx           uint32
}

func fileDialog(save bool, name, dir string) string {
	res := make(chan string, 1)
	go func() {
		runtime.LockOSThread() // 대화 상자는 한 스레드에서
		defer runtime.UnlockOSThread()
		buf := make([]uint16, 4096)
		copy(buf, utf16.Encode([]rune(name)))
		hw, _, _ := pForeground.Call()
		o := openFileName{hwndOwner: hw, lpstrFile: &buf[0], nMaxFile: uint32(len(buf)), nFilterIndex: 1,
			lpstrFilter: u16z("B-Board 파일 (*.bboard)\x00*.bboard\x00모든 파일 (*.*)\x00*.*\x00"), lpstrDefExt: u16("bboard")}
		o.lStructSize = uint32(unsafe.Sizeof(o))
		if dir != "" {
			o.lpstrInitialDir = u16(dir)
		}
		var r uintptr
		if save {
			o.lpstrTitle = u16("B-Board 파일로 저장")
			o.Flags = 0x2 | 0x800 | 0x8 | 0x80000 // OVERWRITEPROMPT | PATHMUSTEXIST | NOCHANGEDIR | EXPLORER
			r, _, _ = pGetSaveFileName.Call(uintptr(unsafe.Pointer(&o)))
		} else {
			o.lpstrTitle = u16("B-Board 파일 열기")
			o.Flags = 0x1000 | 0x800 | 0x8 | 0x80000 // FILEMUSTEXIST | PATHMUSTEXIST | NOCHANGEDIR | EXPLORER
			r, _, _ = pGetOpenFileName.Call(uintptr(unsafe.Pointer(&o)))
		}
		if r == 0 {
			res <- ""
			return
		}
		res <- syscall.UTF16ToString(buf)
	}()
	return <-res
}
func saveDialog(name, dir string) string { return fileDialog(true, name, dir) }
func openDialog() string                 { return fileDialog(false, "", "") }

// ---------------------------------------------------------------- 지우기
func regDeleteTree(sub string) {
	const hkcu = 0x80000001
	pRegDeleteTree.Call(hkcu, uintptr(unsafe.Pointer(u16(sub))))
}

func uninstall() {
	if msgBox("B-Board 프로그램을 이 PC 에서 지울까요?\n\n이 PC 의 '내 보드' 목록도 함께 지워집니다.\n저장해 둔 .bboard 파일은 그대로 남습니다.", mbYesNo|mbIconWarn) != idYes {
		return
	}
	exe, _ := os.Executable()
	dir := filepath.Dir(exe)
	regDeleteTree(`Software\Classes\.bboard`)
	regDeleteTree(`Software\Classes\BBoard.File`)
	regDeleteTree(`Software\Microsoft\Windows\CurrentVersion\Uninstall\B-Board`)
	pSHChangeNotify.Call(0x08000000, 0, 0, 0)
	if d, err := os.UserHomeDir(); err == nil {
		os.Remove(filepath.Join(d, "Desktop", "B-Board.lnk"))
	}
	if a := os.Getenv("APPDATA"); a != "" {
		os.Remove(filepath.Join(a, `Microsoft\Windows\Start Menu\Programs\B-Board.lnk`))
	}
	desk := strings.TrimSpace(psOut("[Environment]::GetFolderPath('Desktop')"))
	if desk != "" {
		os.Remove(filepath.Join(desk, "B-Board.lnk"))
	}
	os.RemoveAll(appDataDir())
	// 실행 중인 자기 자신은 끝난 뒤에 지움
	c := exec.Command("cmd", "/c", "ping 127.0.0.1 -n 3 >nul & rmdir /s /q \""+dir+"\"")
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	c.Start()
	msgBox("B-Board 를 지웠습니다.", mbOK|mbIconInfo)
}

func psOut(script string) string {
	c := exec.Command("powershell", "-NoProfile", "-NonInteractive", "-Command", script)
	c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true, CreationFlags: 0x08000000}
	b, _ := c.Output()
	return string(b)
}
