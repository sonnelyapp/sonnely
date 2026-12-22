# Sonnely 컴퓨터 앱

웹 Sonnely 화면을 창 하나로 띄우는 Windows·macOS 앱이에요. [Tauri](https://tauri.app) 2로 만들어요.
Linux 앱은 Tauri 가 아니라 크롬 앱 창이에요 (아래 "Linux").

운영체제에 든 웹 엔진을 써요: Windows는 WebView2(Edge), macOS는 WKWebView(Safari). 그래서 설치 파일이 몇 MB예요.

- **Windows**: WebView2는 Edge와 같은 엔진이라 Apple Music 전곡(Widevine DRM)이 따로 서명 없이 재생돼요.
  2026-12-09 확인: Widevine·PlayReady 사용 가능, Widevine VMP 검사 `PLATFORM_SECURE_STORAGE_SOFTWARE_VERIFIED`,
  Apple ID 로그인 팝업, 로그인 후 전곡 재생 (30초를 넘겨 끝까지).
- **macOS**: WKWebView에서도 전곡이 재생돼요. 2026-12-09 GitHub Actions에서 만든 universal dmg를 Mac에서 열어
  로그인 후 30초를 넘겨 재생되는 걸 확인했어요. 임시 서명(ad-hoc)이라 처음 열 때 "그래도 열기"가 필요해요.

예전에는 castlabs Electron으로 만들었어요 (설치 파일 120MB, 전곡 재생에 castlabs VMP 서명 필요). 2026-12-09에 Tauri로 바꾸면서 지웠어요.
필요하면 git 기록에서 찾을 수 있어요 (PR #90 이전의 `desktop/`).

## Linux

Tauri 의 Linux 화면(WebKitGTK)은 Apple Music 보호 음원(Widevine)을 못 풀어서 전곡이 안 나와요.
그래서 Linux 앱은 컴퓨터에 있는 크롬 계열 브라우저를 주소창 없는 앱 창(`--app`)으로 띄우는 작은 묶음이에요 (`linux/`).

- `linux/sonnely`: 실행 스크립트. Google Chrome → Edge → Brave → Vivaldi → Chromium 순서로 찾아서 `app.sonnely.app/?from=desktop`을 띄워요.
  브라우저 프로필은 `~/.config/sonnely/browser`에 따로 둬요 (snap 브라우저는 `~/snap/<이름>/common/sonnely`). 크롬이 없으면 안내 창을 띄워요.
- `linux/sonnely.desktop`: 앱 메뉴 바로가기. 아이콘은 `src-tauri/icons`를 같이 써요.
- `linux/build-deb.sh 버전 결과파일`: `.deb`를 만들어요 (약 16KB, 모든 CPU 공통). CI 가 `Sonnely-Linux.deb`로 Release에 같이 올려요.
- 2026-12-10 WSL Ubuntu 26.04 + Google Chrome 159 에서 확인: `.deb` 설치 → 앱 메뉴/`sonnely` 실행 → 플레이어가 앱 창으로 열림, Widevine 사용 가능.
  Linux 크롬에서 music.apple.com 로그인 후 30초를 넘겨 전곡이 재생되는 것도 확인했어요.
- 자동 업데이트는 없어요. 화면은 서버에서 와서 늘 최신이고, 스크립트를 바꿨을 때만 새 `.deb`를 받으면 돼요.
- Chromium(배포판 패키지)은 Widevine 이 없는 경우가 있어서 맨 뒤에 둬요. 그때는 30초 미리듣기만 나올 수 있어요.

## 구조

| 파일 | 하는 일 |
| --- | --- |
| `src-tauri/src/main.rs` | 창 만들기, Apple ID 로그인 팝업 허용, 바깥 링크는 브라우저로, 두 번 켜면 원래 창 |
| `src-tauri/src/bridge.js` | 웹 화면에 먼저 넣는 스크립트: `<html data-desktop>`, Windows 창 버튼, macOS 창 끌기 |
| `dist/index.html` | 켜면 먼저 뜨는 화면. 서버에 닿으면 웹으로 넘어가고, 못 닿으면 안내와 "다시 시도" |
| `src-tauri/capabilities/` | 웹이 부를 수 있는 앱 기능. 창 버튼·창 끌기만 열어 뒀어요 |
| `src-tauri/icons/` | 앱 아이콘. Windows는 꽉 찬 로고, macOS(`icon.icns`)는 규격대로 여백을 둔 로고(`icon-mac.png`) |
| `src-tauri/dmg/` | Mac 설치 창(DMG) 배경. `background.png` + 다시 그리는 `render-background.py` |

웹 쪽은 `src/app/globals.css`의 `html[data-desktop]` 부분이 창 모양을 맞춰요.

- `data-drag`: 이 영역을 잡고 창을 옮겨요. Windows는 WebView2가 `app-region: drag`를 그대로 처리하고, macOS는 `bridge.js`가 처리해요
- `desktop-caption-inset`: Windows 창 버튼 자리(46px × 3)만큼 헤더 오른쪽을 비워요. 버튼 크기를 바꾸면 여기도 같이 바꿔요
- `desktop-traffic-inset`: macOS 신호등 버튼 아래로 내려요
- `data-titlebar="dark"`: 늘 어두운 화면(재생 화면)에서 창 버튼을 밝게 해요

## 켜 보기·설치 파일 만들기

[Rust](https://rustup.rs)와 Node가 있어야 해요.

```powershell
cd desktop
npm install
npm run dev        # 개발용: pnpm dev 로 켠 http://localhost:3000 을 띄워요
npm run build:win  # Windows 설치 파일: src-tauri/target/release/bundle/nsis/Sonnely_<버전>_x64-setup.exe
```

- 띄울 주소는 `SONNELY_URL` 환경 변수로 바꿀 수 있어요. 배포용 빌드는 플레이어 주소 `https://app.sonnely.app`이에요 (`sonnely.app`은 소개·다운로드 페이지).
- 플레이어는 앱 안에서만 열려요. `dist/index.html`이 `?from=desktop`을 붙여 열면 서버(`src/proxy.ts`)가 쿠키를 남겨요.
- macOS dmg는 Mac에서 `npm run build:mac`, 또는 GitHub Actions(`.github/workflows/desktop.yml`)가 만들어요.
  **Actions → 컴퓨터 앱 빌드 → Run workflow**, 결과는 Artifacts `sonnely-windows`·`sonnely-mac`. Mac은 Apple Silicon·Intel 겸용이에요.
  DMG를 열면 앱과 Applications 폴더가 보이고, 배경에 “끌어다 놓으세요” 안내가 나와요 (`src-tauri/dmg/`, `tauri.conf.json`의 `bundle.macOS.dmg`).
  배경을 다시 그릴 때: `python src-tauri/dmg/render-background.py` (Pillow 필요).

**Windows에서 MinGW(gnu) Rust를 쓴다면**: 프로젝트 경로에 한글이 있으면 링커·`windres`가 파일을 못 열어요.
영문 경로로 복사해서 빌드하거나, Visual Studio Build Tools(MSVC) Rust를 써요. GitHub Actions는 MSVC라 괜찮아요.

## 업데이트

- 화면(웹)은 `app.sonnely.app`에 배포하면 바로 바뀌어요. 앱을 다시 설치할 필요가 없어요.
- `desktop/`을 고쳤을 때만 새 버전을 내요. 순서:
  1. `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`의 버전을 올려요 (예: 0.3.2).
  2. 머지한 뒤 같은 버전의 `v` 태그를 올려요 (`git tag v0.3.2 && git push origin v0.3.2`).
  3. GitHub Actions가 설치 파일과 `latest.json`을 공개 저장소 `siregon72/sonnely-releases`에 올려요.
- 설치된 앱(0.3.1부터)은 켜고 8초 뒤 `latest.json`을 확인하고 새 버전을 뒤에서 받아요 (`src-tauri/src/update.rs`).
  - 설정 맨 아래 "업데이트 확인" → "업데이트"를 누르면 바로 받아 설치하고 다시 켜요 (0.4.1부터).
  - Windows: 앱을 완전히 끌 때(트레이 메뉴 "Sonnely 끄기", 또는 설정에서 트레이 숨기기가 꺼진 채로 창 닫기) 조용히 설치돼요. 다음에 켜면 새 버전이에요.
  - macOS: 앱 파일을 바로 바꿔 둬요. 다음에 켤 때 새 버전이에요.
  - 새 버전이 있으면 왼쪽 메뉴 아래에 말풍선이 떠요. "지금 업데이트"를 누르면 바로 설치하고 다시 켜요. 말풍선은 웹에 있어서 0.4.1 이상 앱에 모두 떠요 (`src/components/sidebar/update-bubble.tsx`).
  - 앱이 띄우는 한 줄 알림(`bridge.js`의 `__sonnelyNotice`)은 말풍선이 대신해요. 새 버전 확인에 실패했을 때만 그대로 떠요.
  - 새 버전으로 처음 켜면 "Sonnely가 업데이트됐어요 (0.3.x)." 알림이 한 번 떠요. 마지막으로 켠 버전은 앱 설정 폴더의 `last-version`에 적어 둬요 (Windows `%APPDATA%\app.sonnely.desktop`). 처음 설치했을 때는 안 떠요.
- 업데이트 파일은 Tauri 서명 키로 서명해요.
  - 공개 키는 `tauri.conf.json`에 있어요.
  - 비밀 키는 사용자 컴퓨터 `~/.tauri/sonnely-updater.key`와 GitHub Secrets `TAURI_SIGNING_PRIVATE_KEY`에만 있어요.
  - **비밀 키를 잃어버리면 설치된 앱이 더는 업데이트를 받지 못해요.** 사용자가 직접 새로 설치해야 해서 꼭 따로 보관해요.
- 0.3.0 이하에는 자동 업데이트가 없어서, 그 버전 사용자는 한 번 직접 새로 받아야 해요.

## 아직 남은 것

- **macOS 화면 확인**: 신호등 버튼과 사이드바 로고가 겹치지 않는지, 헤더를 잡고 창을 끌 수 있는지는 아직 못 봤어요.
- **코드 서명**: Windows 인증서, Apple Developer ID 서명·공증이 없어서 처음 열 때 경고가 떠요.
