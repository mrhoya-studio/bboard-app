# B-Board 단독 실행판 (Windows · 아이패드)

인터넷 · 사내망이 없어도 쓰는 개인용 B-Board입니다. 만든 보드는 `.bboard` 파일 하나로 인트라넷 B-Board와 주고받습니다.

- 편집 기능은 인트라넷 B-Board와 같습니다. 인트라넷의 `static/mind/md_*.js`를 그대로 씁니다.
- 공유 · 댓글 · 실시간 커서 · 타이머 공유는 넣지 않았습니다.
- 보드는 그 기기 안(브라우저 저장 공간 IndexedDB)에 저장됩니다. 다른 기기로 옮길 때는 `.bboard` 파일로 저장합니다.

## 폴더

| 폴더 | 내용 |
|---|---|
| `web/` | 완성된 웹 앱. 세 가지 판(Windows · 아이패드 앱 · 오프라인 웹 앱)이 같이 씀 |
| `src/` | 단독 실행판 전용 파일 (`bb_local.js` = 서버 대신 기기에 저장, `bb_zip.js` = .bboard 읽기·쓰기) |
| `windows/` | Windows 프로그램(Go 표준 라이브러리만) + 설치 파일 소스, `build.sh` |
| `ios/` | 아이패드 앱(Swift · WKWebView) 소스, `project.yml`(XcodeGen) |
| `.github/workflows/` | `pages.yml` = 오프라인 웹 앱 올리기, `ios.yml` = .ipa 빌드 |

## .bboard 형식

zip 파일 하나에 다음이 들어 있습니다.

- `board.json`: `{format:"bboard", v:1, title, items:[{id,d}], origin?, bbid?}`
- `files/<이름>.<확장자>`: 이미지 · 영상 · 문서 원본
- 항목 안의 미디어 주소는 `files/<이름>` 으로 적습니다.
- `origin`: 인트라넷에서 저장한 보드면 들어 있습니다. 다시 올릴 때 원래 보드를 찾는 데 씁니다.
- `bbid`: 이 기기의 보드 번호입니다. 같은 파일을 다시 열면 같은 보드로 열립니다.

## 아이패드 설치 파일 한 번에 만들기 (Windows)

이 폴더의 **`Make_iPad_App.bat`** 를 두 번 누르면 아래 과정을 모두 자동으로 합니다 (10분 안팎).

1. Git · GitHub CLI 가 없으면 설치합니다 (winget).
2. GitHub 로그인 — 처음 한 번만 브라우저가 열립니다.
3. 회원님 계정에 **공개 저장소 `bboard-app`** 을 만들고 이 폴더를 올립니다.
4. 오프라인 웹 앱 주소(GitHub Pages)를 켭니다.
5. GitHub 의 Mac 에서 `.ipa` 를 빌드합니다.
6. 이 폴더의 `dist_ipad\` 에 **`BBoard_iPad.ipa`** 와 `웹앱_주소.txt` 를 받아 둡니다.

빌드가 실패하면 `dist_ipad\ios_build_error.txt` 가 생깁니다. 이 파일을 Claude 에게 보내 주세요.
`.ipa` 를 받은 뒤 설치는 아래 "2) 진짜 앱" 의 3~5번(Sideloadly)과 같습니다.

## 아이패드 — Mac 없이 두 가지 방법

### 1) 오프라인 웹 앱 (권장, 무료, Apple 계정 필요 없음)

1. GitHub에 **공개(Public)** 저장소를 만들고 이 폴더를 올립니다. 무료 계정의 GitHub Pages는 공개 저장소만 됩니다. 보드 내용은 저장소에 올라가지 않고 아이패드 안에만 저장됩니다.
2. 저장소 **Settings › Pages › Build and deployment › Source** 를 **GitHub Actions** 로 바꿉니다.
3. **Actions** 탭에서 **iPad 웹 앱 (GitHub Pages)** › **Run workflow** 를 누릅니다. 1~2분 뒤 주소가 나옵니다(예: `https://<아이디>.github.io/<저장소>/`).
4. 아이패드 **Safari** 로 그 주소를 엽니다. **공유 › 홈 화면에 추가** 를 누릅니다.
5. 홈 화면의 B-Board를 한 번 실행합니다. 그 뒤에는 비행기 모드에서도 열립니다.

파일 주고받기:

- **저장:** 보드 메뉴 › **파일로 저장** › 공유 시트에서 **파일에 저장**
- **열기:** 첫 화면 **📂 파일 열기** › 파일 앱에서 고르기

### 2) 진짜 앱 (.ipa) — GitHub의 Mac으로 빌드, Windows의 Sideloadly로 설치

1. **Actions** 탭에서 **iPad 앱 (.ipa)** › **Run workflow** 를 누릅니다. 약 5~10분 걸립니다.
2. 끝난 작업의 **Artifacts › BBoard_iPad_ipa** 를 받아 압축을 풉니다. 안에 `BBoard_iPad.ipa` 가 있습니다.
3. Windows에 iTunes(또는 Apple Devices)와 **Sideloadly** (https://sideloadly.io)를 설치합니다.
4. 아이패드를 USB로 연결합니다. Sideloadly에 `.ipa` 를 끌어 놓고 Apple ID를 넣은 뒤 **Start** 를 누릅니다.
5. 아이패드 **설정 › 일반 › VPN 및 기기 관리** 에서 그 Apple ID를 **신뢰** 합니다. iPadOS 16 이상은 **설정 › 개인정보 보호 및 보안 › 개발자 모드** 를 켜야 합니다.

- 무료 Apple ID는 7일마다 다시 설치해야 합니다. 앱 안의 보드는 그대로 남습니다.
- 유료 개발자 계정(연 99달러)은 1년 동안 유지됩니다.
- 파일 앱에서 `.bboard` 를 누르면 B-Board 앱으로 열립니다.

## Windows

`windows/build.sh` 를 실행하면 `dist/BBoard_Setup.exe` · `dist/BBoard.exe` 가 만들어집니다. 리눅스에서 교차 빌드할 수 있고 Go 1.22 이상과 llvm-rc · ImageMagick 이 필요합니다.

- 이 PC 안에서만 도는 작은 서버(127.0.0.1:47811)를 켭니다. 화면은 Windows에 들어 있는 **Edge 앱 창**으로 엽니다. Edge가 없으면 Chrome, 둘 다 없으면 기본 브라우저를 씁니다.
- 창을 모두 닫으면 서버도 꺼집니다.
- 다른 웹 사이트가 이 서버를 부르지 못하도록 주소 확인과 실행할 때마다 바뀌는 비밀 값을 씁니다.

## 인트라넷 코드가 바뀌었을 때

인트라넷 `Intranet` 폴더 경로를 `INTRA` 로 주고 `build_web.sh` 를 실행합니다. `web/` 이 새로 만들어집니다. 그다음 `windows/build.sh` 를 실행하고, GitHub에 올리면 웹 앱 · .ipa 가 다시 만들어집니다.
