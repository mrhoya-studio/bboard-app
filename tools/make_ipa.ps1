# B-Board 아이패드 설치 파일(.ipa) 만들기 — 이 폴더를 GitHub 에 올리고 GitHub 의 Mac 으로 빌드해서 받아 옴
# 처음 한 번만 GitHub 로그인(브라우저)이 필요합니다. Mac 은 필요 없습니다.
$ErrorActionPreference = 'Continue'   # Windows PowerShell 5.1: 'Stop' 이면 git/gh 의 안내 글(stderr)도 오류로 멈춤
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$Root = Split-Path -Parent $PSScriptRoot
$Repo = 'bboard-app'
Set-Location $Root

function Say($t, $c = 'Gray') { Write-Host $t -ForegroundColor $c }
function Step($t) { Write-Host ''; Write-Host "▶ $t" -ForegroundColor Cyan }
function Fail($t) { Write-Host ''; Write-Host "✖ $t" -ForegroundColor Red; Read-Host '엔터를 누르면 닫힙니다'; exit 1 }
function Refresh-Path {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
  foreach ($p in @("$env:ProgramFiles\Git\cmd", "$env:ProgramFiles\GitHub CLI", "${env:LOCALAPPDATA}\Programs\Git\cmd")) { if (Test-Path $p) { $env:Path += ";$p" } }
}
function Need($exe, $id, $name) {
  Refresh-Path
  if (Get-Command $exe -ErrorAction SilentlyContinue) { return }
  Say "$name 이(가) 없어 설치합니다 (winget)…" Yellow
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { Fail "winget 이 없습니다. $name 을(를) 직접 설치한 뒤 다시 실행하세요." }
  winget install --id $id -e --accept-source-agreements --accept-package-agreements --silent | Out-Host
  Refresh-Path
  if (-not (Get-Command $exe -ErrorAction SilentlyContinue)) { Fail "$name 설치 후에도 찾지 못했습니다. 창을 닫고 다시 실행해 보세요." }
}

Say '=== B-Board 아이패드 설치 파일 만들기 ===' White
Step '1/6 필요한 프로그램 확인 (Git · GitHub CLI)'
Need 'git' 'Git.Git' 'Git'
Need 'gh' 'GitHub.cli' 'GitHub CLI'

Step '2/6 GitHub 로그인'
gh auth status 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
  Say '브라우저가 열리면 화면의 코드를 넣고 GitHub 에 로그인해 주세요 (처음 한 번만).' Yellow
  gh auth login --hostname github.com --git-protocol https --web --scopes 'repo,workflow'
  if ($LASTEXITCODE -ne 0) { Fail 'GitHub 로그인을 하지 못했습니다.' }
}
gh auth setup-git | Out-Null
$Owner = (gh api user --jq .login).Trim()
Say "GitHub 계정: $Owner" Green

Step "3/6 저장소 올리기 ($Owner/$Repo · 공개)"
if (-not (Test-Path (Join-Path $Root '.git'))) {
  git init -b main | Out-Null
}
if (-not (git config user.name)) { git config user.name $Owner }
if (-not (git config user.email)) { git config user.email "$Owner@users.noreply.github.com" }
git add -A
git commit -m "B-Board standalone $(Get-Date -Format 'yyyy-MM-dd HH:mm')" 2>$null | Out-Null
gh repo view "$Owner/$Repo" 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
  gh repo create "$Owner/$Repo" --public --description 'B-Board standalone (Windows / iPad, offline)' | Out-Host
  if ($LASTEXITCODE -ne 0) { Fail '저장소를 만들지 못했습니다.' }
}
git remote remove origin 2>$null
git remote add origin "https://github.com/$Owner/$Repo.git"
git push -u origin main --force
if ($LASTEXITCODE -ne 0) { Fail '저장소에 올리지 못했습니다.' }

Step '4/6 아이패드 오프라인 웹 앱 주소 켜기 (GitHub Pages)'
gh api -X POST "repos/$Owner/$Repo/pages" -f build_type=workflow 2>$null | Out-Null
gh api -X PUT "repos/$Owner/$Repo/pages" -f build_type=workflow 2>$null | Out-Null
gh workflow run pages.yml -R "$Owner/$Repo" 2>$null | Out-Null
$PagesUrl = "https://$Owner.github.io/$Repo/"

Step '5/6 GitHub 의 Mac 에서 .ipa 빌드 (5~10분)'
Start-Sleep -Seconds 3
$before = (gh run list -R "$Owner/$Repo" --workflow ios.yml --limit 1 --json databaseId --jq '.[0].databaseId' 2>$null)
gh workflow run ios.yml -R "$Owner/$Repo" --ref main
if ($LASTEXITCODE -ne 0) { Fail '빌드를 시작하지 못했습니다.' }
$runId = $null
for ($i = 0; $i -lt 30 -and -not $runId; $i++) {
  Start-Sleep -Seconds 4
  $id = (gh run list -R "$Owner/$Repo" --workflow ios.yml --limit 1 --json databaseId --jq '.[0].databaseId' 2>$null)
  if ($id -and $id -ne $before) { $runId = $id.Trim() }
}
if (-not $runId) { Fail '빌드 작업을 찾지 못했습니다. github.com 의 Actions 탭을 확인하세요.' }
Say "빌드 진행: https://github.com/$Owner/$Repo/actions/runs/$runId" Gray
gh run watch $runId -R "$Owner/$Repo" --exit-status
$ok = ($LASTEXITCODE -eq 0)

Step '6/6 결과 받기'
$Out = Join-Path $Root 'dist_ipad'
New-Item -ItemType Directory -Force -Path $Out | Out-Null
if ($ok) {
  gh run download $runId -R "$Owner/$Repo" -n BBoard_iPad_ipa -D $Out
  $ipa = Get-ChildItem $Out -Filter *.ipa -Recurse | Select-Object -First 1
  if (-not $ipa) { Fail '.ipa 파일을 받지 못했습니다.' }
  Say ''
  Say "✔ 완성: $($ipa.FullName)" Green
  Say "  · 설치: Sideloadly(https://sideloadly.io) 에 이 파일을 끌어 놓고 Apple ID 로 [Start]" Gray
  Say "  · 오프라인 웹 앱 주소 (아이패드 Safari → 공유 → 홈 화면에 추가): $PagesUrl" Gray
  Set-Content -Path (Join-Path $Out '웹앱_주소.txt') -Value $PagesUrl -Encoding UTF8
  Start-Process explorer.exe $Out
} else {
  $log = Join-Path $Out 'ios_build_error.txt'
  gh run view $runId -R "$Owner/$Repo" | Out-File -FilePath $log -Encoding utf8   # 요약 · 알림(러너를 못 받은 경우 등)
  gh run view $runId -R "$Owner/$Repo" --log-failed | Out-File -FilePath $log -Encoding utf8 -Append
  Fail "빌드가 실패했습니다. $log 파일을 Claude 에게 보내 주세요."
}
Read-Host '엔터를 누르면 닫힙니다'
