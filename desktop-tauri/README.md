# Sonnely 컴퓨터 앱 (Tauri)

웹 Sonnely 화면을 창 하나로 띄우는 Windows·macOS 앱이에요. [Tauri](https://tauri.app) 2로 만들어요.

`desktop/`(Electron) 앱을 대신하려고 만들었어요. 운영체제에 든 웹 엔진을 써서 설치 파일이 훨씬 작아요.

| | Electron (`desktop/`) | Tauri (`desktop-tauri/`) |
| --- | --- | --- |
| 웹 엔진 | castlabs Chromium (앱에 넣음) | Windows WebView2 (Edge), macOS WKWebView (Safari) |
| Windows 설치 파일 | 약 120MB | 몇 MB |
| Apple Music 전곡 (Windows) | castlabs VMP 서명 필요 | 서명 없이 됨 (Edge의 Widevine) |
| Apple Music 전곡 (macOS) | VMP 서명 필요 | **아직 확인 못 함** (WKWebView의 FairPlay) |

Windows에서 확인한 것 (2026-12-09): Widevine·PlayReady 사용 가능, castlabs VMP Lab `PLATFORM_SECURE_STORAGE_SOFTWARE_VERIFIED`,
Apple ID 로그인 팝업, 로그인 후 전곡 재생 (30초를 넘겨 끝까지).

## 구조

| 파일 | 하는 일 |
| --- | --- |
| `src-tauri/src/main.rs` | 창 만들기, Apple ID 로그인 팝업 허용, 바깥 링크는 브라우저로, 두 번 켜면 원래 창 |
| `src-tauri/src/bridge.js` | 웹 화면에 먼저 넣는 스크립트: `<html data-desktop>`, Windows 창 버튼, macOS 창 끌기 |
| `dist/index.html` | 켜면 먼저 뜨는 화면. 서버에 닿으면 웹으로 넘어가고, 못 닿으면 안내와 "다시 시도" |
| `src-tauri/capabilities/` | 웹이 부를 수 있는 앱 기능. 창 버튼·창 끌기만 열어 뒀어요 |
| `src-tauri/icons/` | 앱 아이콘. Windows는 꽉 찬 로고, macOS(`icon.icns`)는 규격대로 여백을 둔 로고(`icon-mac.png`) |

웹 쪽은 Electron 앱과 같은 표시를 써요 (`src/app/globals.css`의 `html[data-desktop]`).

- `data-drag`: 이 영역을 잡고 창을 옮겨요. Windows는 WebView2가 `app-region: drag`를 그대로 처리하고, macOS는 `bridge.js`가 처리해요
- `desktop-caption-inset`: Windows 창 버튼 자리(46px × 3)만큼 헤더 오른쪽을 비워요 (`bridge.js`가 덮어써요)
- `desktop-traffic-inset`: macOS 신호등 버튼 아래로 내려요
- `data-titlebar="dark"`: 늘 어두운 화면(재생 화면)에서 창 버튼을 밝게 해요

## 켜 보기·설치 파일 만들기

[Rust](https://rustup.rs)와 Node가 있어야 해요.

```powershell
cd desktop-tauri
npm install
npm run dev        # 개발용: pnpm dev 로 켠 http://localhost:3000 을 띄워요
npm run build:win  # Windows 설치 파일: src-tauri/target/release/bundle/nsis/Sonnely_<버전>_x64-setup.exe
```

- 띄울 주소는 `SONNELY_URL` 환경 변수로 바꿀 수 있어요. 배포용 빌드는 `https://sonnely.app`이에요.
- macOS dmg는 Mac에서 `npm run build:mac`, 또는 GitHub Actions(`.github/workflows/desktop-tauri.yml`)가 만들어요.
  **Actions → 컴퓨터 앱 빌드 (Tauri) → Run workflow**, 결과는 Artifacts `sonnely-windows`·`sonnely-mac`. Mac은 Apple Silicon·Intel 겸용이에요.

**Windows에서 MinGW(gnu) Rust를 쓴다면**: 프로젝트 경로에 한글이 있으면 링커·`windres`가 파일을 못 열어요.
영문 경로로 복사해서 빌드하거나, Visual Studio Build Tools(MSVC) Rust를 써요. GitHub Actions는 MSVC라 괜찮아요.

## 아직 남은 것

- **macOS 전곡 재생 확인**: Mac에서 dmg를 열어 로그인 → 곡이 30초를 넘겨 재생되는지 봐야 해요.
  안 되면 macOS는 Electron 앱(`desktop/`)을 계속 써요.
- **코드 서명**: Windows 인증서, Apple Developer ID 서명·공증이 없어서 처음 열 때 경고가 떠요.
- **자동 업데이트**: 없어요 (Tauri updater 플러그인으로 붙일 수 있어요).
