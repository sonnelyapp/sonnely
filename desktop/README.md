# Sonnely 컴퓨터 앱

웹 Sonnely 화면을 창 하나로 띄우는 Windows·macOS 앱이에요.
Apple Music 곡은 DRM(Widevine)으로 보호돼서, 일반 Electron 대신
[castlabs Electron (ECS)](https://github.com/castlabs/electron-releases)을 써요.

## 켜 보기 (개발)

1. 웹을 먼저 켜요. 프로젝트 맨 위 폴더(desktop 바깥)에서:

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

## 전곡 재생: VMP 서명

Apple은 VMP 서명(Widevine 검증 서명)이 있는 앱에만 전곡 라이선스를 줘요.
서명이 없으면 재생 목록까지는 들어가지만 라이선스가 `{"errorCode":-42585,"status":-1021}`로
거절되고 MusicKit은 `MEDIA_LICENSE` 오류를 내요.

1. 처음 한 번, castlabs EVS 도구를 깔고 무료 계정을 만들어요 (메일로 온 인증 코드까지 넣어요):

   ```powershell
   py -m pip install --user --upgrade castlabs-evs
   py -m castlabs_evs.account signup
   ```

2. 개발용 Electron에 서명해요. `npm install`로 Electron을 다시 받으면 서명이 사라지니 그때마다 해요:

   ```powershell
   npm run sign
   npm run verify
   ```

   로그인 토큰은 한 달쯤 지나면 만료돼요. 그러면 `py -m castlabs_evs.account reauth`로 다시 받아요.

**확인 방법**: 앱 안에서 [castlabs VMP Lab](https://castlabs.github.io/wv-vmp-lab/)의 "Load Content"를 누르면
라이선스 서버가 본 상태가 나와요. `PLATFORM_SOFTWARE_VERIFIED`면 정상, `PLATFORM_TAMPERED`면 서명이 깨졌거나 없어요.

**주의: 직접 띄워야 해요.** Claude 데스크톱 앱처럼 MSIX로 설치된 앱 안에서 Electron을 띄우면, Windows가 그 앱의
샌드박스 환경을 물려줘서 서명이 정상이어도 `PLATFORM_TAMPERED`가 나와요. 내 PowerShell·Windows 터미널에서
`npm start`로 켜면 괜찮아요. (`--no-sandbox`를 붙이면 그 안에서도 되지만 시험할 때만 써요.)

## 설치 파일 만들기 (Windows)

```powershell
cd desktop
npm run dist
```

`dist/Sonnely-Setup-<버전>.exe`가 나와요 (약 120MB). 설치한 앱은 `https://sonnely.app`을 띄워요.

- `build/vmp-sign.js`가 electron-builder의 `afterSign` 단계에서 `Sonnely.exe`에 VMP 서명을 하고 확인까지 해요.
  아이콘·버전 정보를 exe에 넣은 **뒤에** 서명해야 해서 `afterPack`이 아니라 `afterSign`이에요. EVS 로그인이 만료됐으면 여기서 멈춰요 (`py -m castlabs_evs.account reauth`).
- Windows 코드 서명 인증서가 없어서 설치할 때 "Windows의 PC 보호" 경고가 떠요 ("추가 정보 → 실행"으로 넘어가요).
  인증서를 붙이면 코드 서명 → VMP 서명 순서가 그대로 유지돼요 (afterSign은 코드 서명 다음).
- 아이콘은 `build/icon.ico`·`icon.png`. 웹 로고(`src/app/icon.svg`)를 16~256px로 그린 거예요.
- macOS는 아직 없어요. 서명·공증에 Mac이 필요해요.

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

- **설치 파일(.exe, .dmg)**: 웹을 배포해서 실제 주소가 생기면 만들어요. electron-builder의 `afterSign`에서
  VMP 서명을 해요 (Windows는 코드 서명 **뒤**, macOS는 코드 서명 **앞**).
- **macOS**: 코드는 macOS도 고려했지만 Mac에서 직접 켜 보지는 않았어요.
