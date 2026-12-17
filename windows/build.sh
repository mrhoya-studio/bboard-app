#!/bin/bash
# Windows 프로그램 만들기 (리눅스에서 교차 빌드) → dist/BBoard_Setup.exe, dist/BBoard.exe(설치 없이 실행)
set -e
W=$(cd "$(dirname "$0")" && pwd); cd "$W"
bash ../build_web.sh >/dev/null
rm -rf app/web && cp -r ../web app/web && rm -f app/web/sw.js
mkdir -p dist res
convert ../web/icons/bboard-512.png -define icon:auto-resize=256,128,64,48,32,24,16 res/bboard.ico
mkrc() {  # $1 설명  $2 내부 이름
cat > res/$2.rc <<RC
#pragma code_page(65001)
1 ICON "bboard.ico"
1 24 "app.manifest"
1 VERSIONINFO
FILEVERSION 1,0,1,0
PRODUCTVERSION 1,0,1,0
FILEOS 0x40004
FILETYPE 0x1
BEGIN
  BLOCK "StringFileInfo"
  BEGIN
    BLOCK "041204B0"
    BEGIN
      VALUE "CompanyName", "BIRDHAND"
      VALUE "FileDescription", "$1"
      VALUE "FileVersion", "1.0.1"
      VALUE "ProductName", "B-Board"
      VALUE "ProductVersion", "1.0.1"
      VALUE "OriginalFilename", "$2.exe"
      VALUE "LegalCopyright", "(c) BIRDHAND"
    END
  END
  BLOCK "VarFileInfo"
  BEGIN
    VALUE "Translation", 0x412, 1200
  END
END
RC
(cd res && llvm-rc -no-preprocess -c 65001 -fo $2.res $2.rc && llvm-cvtres -machine:x64 -out:$2.syso $2.res >/dev/null)
}
mkrc "B-Board" BBoard; cp res/BBoard.syso app/rsrc_windows_amd64.syso
mkrc "B-Board 설치" BBoard_Setup; cp res/BBoard_Setup.syso setup/rsrc_windows_amd64.syso
export CGO_ENABLED=0 GOOS=windows GOARCH=amd64 GOFLAGS=-trimpath
go build -ldflags "-H windowsgui -s -w" -o dist/BBoard.exe ./app
cp dist/BBoard.exe setup/BBoard.exe; cp res/bboard.ico setup/bboard.ico
go build -ldflags "-H windowsgui -s -w" -o dist/BBoard_Setup.exe ./setup
rm -f setup/BBoard.exe
ls -la dist
