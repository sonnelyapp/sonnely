# Sonnely 컴퓨터 앱

웹 Sonnely 화면을 창 하나로 띄우는 Windows·macOS 앱이에요.
Apple Music 곡은 DRM(Widevine)으로 보호돼서, 일반 Electron 대신
[castlabs Electron (ECS)](https://github.com/castlabs/electron-releases)을 써요.

## 켜 보기 (개발)

1. 웹을 먼저 켜요. `loop-music` 폴더에서:

   ```powershell
   pnpm dev
   ```

2. 다른 터미널에서 앱을 켜요. 처음 한 번만 `npm install`이 필요해요 (Electron 내려받기, 약 100MB):

   ```powershell
   cd desktop
   npm install
   npm start
   ```

다른 주소를 띄우려면 `SONNELY_URL`을 넣어요. 예: `$env:SONNELY_URL="https://내-주소"; npm start`

## 들어 있는 것

| 파일 | 하는 일 |
| --- | --- |
| `main.js` | 창 만들기, Widevine 준비, Apple ID 로그인 팝업 허용, 바깥 링크는 브라우저로 |
| `preload.js` | `<html data-desktop>` 표시, 화면 모드에 맞춰 창 버튼 색 바꾸기 |
| `offline.html` | 서버에 못 닿았을 때 안내 화면 |

웹 쪽은 `src/app/globals.css`의 `html[data-desktop]` 부분이 창 모양을 맞춰요.

- `data-drag`: 이 영역을 잡고 창을 옮겨요 (헤더, 사이드바 로고 줄, 재생 화면 위쪽)
- `desktop-caption-inset`: Windows 창 버튼 자리만큼 오른쪽을 비워요
- `desktop-traffic-inset`: macOS 신호등 버튼 아래로 내려요
- `data-titlebar="dark"`: 늘 어두운 화면(재생 화면)에서 창 버튼을 밝게 해요

## 아직 남은 것

- **Apple Music 전체 곡 재생**: Widevine 자체는 켜져요. 하지만 Apple 쪽이 VMP 서명을 요구하면
  castlabs EVS 무료 계정으로 앱에 서명해야 해요 (`python -m castlabs_evs.account signup` →
  `python -m castlabs_evs.vmp sign-pkg node_modules/electron/dist`). Apple 키를 받은 뒤 실제로 틀어 보고 정해요.
- **설치 파일(.exe, .dmg)**: 웹을 배포해서 실제 주소가 생기면 만들어요 (electron-builder + VMP 서명).
- **macOS**: 코드는 macOS도 고려했지만 Mac에서 직접 켜 보지는 않았어요.
