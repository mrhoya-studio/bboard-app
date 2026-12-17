#!/bin/bash
# 인트라넷 B-Board 코드(static/mind) + 단독 실행판 파일 → web/ (Windows 프로그램 · 아이패드 앱 · 오프라인 웹 앱 공용)
set -e
INTRA=${INTRA:-/tmp/w/b/Intranet}
D=$(cd "$(dirname "$0")" && pwd); W=$D/web
if [ ! -d "$INTRA/static/mind" ]; then echo "인트라넷 폴더($INTRA)가 없어 web/ 를 그대로 씁니다 (INTRA=인트라넷\Intranet 경로 로 지정 가능)"; exit 0; fi
rm -rf "$W"; mkdir -p "$W/mind" "$W/vendor/pdfjs" "$W/icons"
cp "$D"/src/{index.html,bb.css,bb_local.js,bb_zip.js,manifest.webmanifest} "$W/"
cp "$INTRA"/static/mind/{md_core.js,md_view.js,md_ui.js,md.css,md_tpl.css} "$W/mind/"
cp "$INTRA"/static/vendor/pdfjs/* "$W/vendor/pdfjs/"
cp "$INTRA"/static/mind/app/*.png "$W/icons/"
cd "$W"
FILES=$(find . -type f ! -name sw.js | sed 's#^\./##' | sort | python3 -c "import sys,json;print(json.dumps(['./']+['./'+l.strip() for l in sys.stdin if l.strip()]))")
VER=$(cat $(find . -type f | sort) | sha1sum | cut -c1-10)
sed -e "s#__VER__#$VER#" -e "s#__FILES__#$FILES#" "$D/src/sw.js" > sw.js
echo "web/ 만듦 ($VER, $(find . -type f | wc -l) 파일)"
