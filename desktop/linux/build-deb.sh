#!/bin/sh
# Linux 설치 파일(.deb)을 만들어요. 사용: sh desktop/linux/build-deb.sh 버전 결과파일
# 예: sh desktop/linux/build-deb.sh 0.3.1 out/Sonnely-Linux.deb
# 안에는 실행 스크립트·바로가기·아이콘만 있어요 (화면은 app.sonnely.app 에서 와요). 그래서 모든 CPU 에서 같은 파일이에요.
set -eu

VERSION="$1"
OUT="$2"
HERE="$(cd "$(dirname "$0")" && pwd)"
ICONS="$HERE/../src-tauri/icons"
ROOT="$(mktemp -d)"
chmod 755 "$ROOT"
trap 'rm -rf "$ROOT"' EXIT

install -Dm755 "$HERE/sonnely" "$ROOT/usr/bin/sonnely"
install -Dm644 "$HERE/sonnely.desktop" "$ROOT/usr/share/applications/sonnely.desktop"
install -Dm644 "$ICONS/32x32.png" "$ROOT/usr/share/icons/hicolor/32x32/apps/sonnely.png"
install -Dm644 "$ICONS/128x128.png" "$ROOT/usr/share/icons/hicolor/128x128/apps/sonnely.png"
install -Dm644 "$ICONS/128x128@2x.png" "$ROOT/usr/share/icons/hicolor/256x256/apps/sonnely.png"

mkdir -p "$ROOT/DEBIAN"
cat > "$ROOT/DEBIAN/control" <<CONTROL
Package: sonnely
Version: $VERSION
Architecture: all
Maintainer: Sonnely <help@sonnely.app>
Section: sound
Priority: optional
Homepage: https://sonnely.app
Suggests: google-chrome-stable | chromium | microsoft-edge-stable | brave-browser
Description: Apple Music player
 Sonnely opens the Sonnely player in an app window of Google Chrome
 (or another Chromium-based browser), which is needed for Apple Music playback.
CONTROL

mkdir -p "$(dirname "$OUT")"
dpkg-deb --root-owner-group --build "$ROOT" "$OUT"
ls -l "$OUT"
