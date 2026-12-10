# Sonnely 인수인계 (AI 작업자용)

이 프로젝트를 이어서 작업하는 AI를 위한 문서예요. **코드를 고치기 전에 이 문서와 `AGENTS.md`를 끝까지 읽어 주세요.**
마지막 정리: 2026-12-10 (PR #102까지 머지, 컴퓨터 앱 v0.3.2 배포 — Windows·Mac·Linux. 아래 "7. 다음 할 일"을 보세요)

---

## 1. 무슨 프로젝트인가

- **Sonnely**: Apple Music을 연결해서 듣는 음악 플레이어예요. Cider처럼 Apple Music의 다른 모습이에요. Apple과 제휴한 서비스는 아니에요.
- 원래 이름은 **Loop**였어요. 인디 음악 업로드 플랫폼으로 시작했다가 Apple Music 클라이언트로 완전히 바꿨어요.
  - 업로드·댓글·팔로우·Supabase 로그인 같은 예전 기능은 다 지웠어요.
  - GitHub 저장소는 **공개** `sonnelyapp/sonnely`예요 (2026-12-10 조직 `sonnelyapp`으로 옮기며 공개). 로컬 폴더 `loop-music`은 예전 이름 그대로예요.
    - 옮길 때 커밋 작성자 이메일을 GitHub 가림 주소로 바꾼 기록으로 새로 올렸어요 (개인 Gmail 이 공개되지 않게). 그래서 커밋 번호가 예전과 다르고, PR 번호는 #116부터 이어지지 않고 새로 시작해요. 예전 PR·`v` 태그는 비공개 보관용 `siregon72/sonnely`(원격 이름 `old`)에만 있어요.
    - 커밋 이메일은 꼭 가림 주소(`git config user.email`)로. 저장소가 공개라 커밋에 들어간 이메일은 누구나 봐요.
    - Vercel 은 무료 요금제라 **조직의 비공개 저장소에서는 배포를 못 해요.** 공개로 둬야 해요.
    - 설치 파일 저장소 `siregon72/sonnely-releases`는 그대로예요. 설치된 앱이 그 주소에서 업데이트를 받아서 옮기면 안 돼요.
- 구성
  - **웹**: Next.js 16.5 (App Router, `cacheComponents`), React 19, Tailwind 4, Base UI(shadcn), pnpm
  - **컴퓨터 앱**: `desktop/`, Tauri 2. 웹 플레이어(app.sonnely.app)를 창으로 띄워요. Windows는 WebView2, macOS는 WKWebView.
    - 2026-12-09: 처음엔 "웹만" 하기로 했다가 같은 날 컴퓨터 앱(Windows·macOS)을 배포하기로 바꿨어요.
    - 2026-12-10: 브라우저에서 듣기는 막고 컴퓨터 앱에서만 듣게 했어요 (#91). 휴대폰 앱은 사용자가 나중에 만들 예정이에요.
    - 2026-12-09: castlabs Electron → Tauri로 바꾸고 Electron·castlabs 관련은 모두 지웠어요 (사용자 요청, PR #90).
      Windows·macOS 둘 다 서명 없이 전곡 재생 확인 (Mac은 사용자 친구 Mac에서). `desktop/README.md`를 보세요.
    - 2026-12-10: **Linux 앱**도 냈어요 (#101, v0.3.2). Tauri Linux 화면(WebKitGTK)은 Widevine 이 없어 전곡이 안 나와서,
      Tauri 대신 컴퓨터에 깔린 Google Chrome(등 크롬 계열)을 앱 창(`--app`)으로 띄우는 작은 `.deb`예요 (`desktop/linux`).
      Linux 크롬은 Widevine 이 들어 있어서 전곡이 돼요. 처음엔 "준비 중"으로 두기로 했다가(#97) 사용자가 "Linux도 앱으로"를 골랐어요.
      Linux 앱은 따로 자동 업데이트가 없어요. 화면은 `app.sonnely.app`이라 웹을 배포하면 바로 바뀌고, 실행 스크립트를 바꿀 때만 `.deb`를 다시 받아야 해요.
  - **음악**: Apple MusicKit JS v3(브라우저) + Apple Music API
- 배포: Vercel. 주소가 둘이에요 (2026-12-09, 사용자 결정). 순서는 `docs/deploy.md`에 있어요.
  - `sonnely.app`: 소개·다운로드 페이지 (`src/app/(site)/welcome`, 영어 기본 · `/ko` 한국어)와 약관. 다른 경로는 첫 화면으로 보내요.
  - `app.sonnely.app`: 플레이어. **컴퓨터 앱 안에서만 열려요** (사용자 결정: 웹으로 되면 앱을 안 받을까 봐. 휴대폰 앱은 나중에 만들 예정).
    앱 시작 화면이 `?from=desktop`을 붙여 열면 서버가 `sonnely-desktop` 쿠키를 남기고, 쿠키가 없는 브라우저는 `sonnely.app`으로 보내요.
  - 둘 다 같은 Vercel 프로젝트이고, 주소에 따라 나누는 건 `src/proxy.ts`예요. localhost·미리보기 주소는 막지 않아서 개발할 때는 브라우저로 플레이어를 보고, 소개 페이지는 `/welcome`에서 봐요.

## 2. 켜는 법

```powershell
pnpm install
pnpm dev          # http://localhost:3000
```

- Apple 키는 `.env.local`에 있어요: `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`. 예시는 `.env.example`에 있어요.
  - **키 값은 절대 채팅·코드·커밋에 넣지 마세요.**
  - 키를 다시 넣을 때는 사용자가 `scripts/set-apple-key.ps1`을 직접 실행해요.
- 컴퓨터 앱: `desktop/README.md`를 보세요 (`cd desktop`, `npm install`, `npm run dev`). desktop만 pnpm이 아니라 **npm**이고, Rust가 필요해요.
  - 이 Windows PC는 MinGW(gnu) Rust예요. 프로젝트 경로에 한글이 있어서 영문 경로로 복사해 빌드해야 해요 (README 참고).
  - **창 닫기:** 0.4.2부터 기본은 창을 닫으면(Alt+F4 포함) 앱이 완전히 꺼져요 (Spotify 방식, 사용자 요청). 설정 > 컴퓨터 앱 "창을 닫을 때 트레이로 숨기기"를 켜면 숨기만 하고 음악이 계속 나와요 (`prefs.rs`, 앱 설정 폴더의 `close-to-tray` 파일, 명령 `get_close_to_tray`·`set_close_to_tray`, 웹 `settings/close-to-tray.tsx`). 0.4.0~0.4.1은 늘 숨겼어요. 트레이 아이콘은 늘 있어요: Windows 는 왼쪽 클릭으로 창 열기, 오른쪽 클릭으로 메뉴(열기·재생/일시정지·이전·다음·끄기). macOS 는 메뉴 막대 아이콘을 누르면 메뉴, Dock 아이콘을 누르면 창이 다시 떠요.
    - 재생 메뉴는 웹에 `sonnely:media` 이벤트(`toggle`·`next`·`previous`)를 보내고 `player-provider.tsx`가 받아요.
  - 앱은 페이지마다 `window.__SONNELY__ = { url, platform, version }`을 넣어요. 설정 맨 아래 "Sonnely Windows 앱 · 버전 0.4.1"이 이걸 읽어요 (`settings/app-version.tsx`). `version`은 0.4.1부터라, 그 전 앱이면 "버전 0.4.0 이하"로 보여요.
  - 같은 줄의 **"업데이트 확인"** 버튼은 앱 명령 `check_update`(새 버전 번호 또는 null)·`install_update`(받아서 설치하고 다시 켜기)를 불러요 (`update.rs`). 원격 페이지가 부르려면 `build.rs`의 `AppManifest` 명령 목록과 `capabilities/remote.json`의 `allow-check-update`·`allow-install-update`가 있어야 해요. 0.4.0 이하 앱·Linux 앱(크롬 창)은 버튼이 안 보여요.
  - 시험할 때 "업데이트"를 누르면 진짜 설치 프로그램이 돌아서 이 PC에 설치된 Sonnely 를 바꿔요. 확인만 하려면 시험용 복사본의 버전을 낮춰 "업데이트 확인"까지만 눌러 보세요.
    - Windows 업데이트 설치는 앱이 완전히 꺼질 때 돼요 (트레이 메뉴 "Sonnely 끄기", 또는 트레이 숨기기가 꺼진 채로 창 닫기).
    - 이 PC에는 설치된 Sonnely 가 켜져 있을 수 있어요. 시험 빌드는 같은 아이디면 single-instance 로 그 앱에 넘어가고 꺼져요. 시험용 복사본에서만 `identifier`를 바꿔 빌드하세요.
- 검사: `npx tsc --noEmit -p .` 와 `pnpm lint`. 테스트 코드는 없어요. **prettier는 안 써요** (전체 포맷 돌리지 마세요).
  - 코드 모양: 세미콜론 없음, 큰따옴표, 한 줄 120자 정도. 주석은 한국어로 왜 그렇게 했는지 써요.

## 3. 코드 지도

| 위치 | 하는 일 |
|---|---|
| `src/app/(player)/*` | 플레이어 화면. 홈 `/`, 신곡 `/new`, 라디오 `/radio`, 차트 `/chart`, 검색, 앨범·아티스트·플레이리스트, 보관함 `/library`, 설정. 틀(왼쪽 메뉴·재생 막대·MusicKit)은 `(player)/layout.tsx`, 없는 주소는 `[...missing]`이 틀 안 404로 보여요 |
| `src/app/(site)/*`, `src/components/landing/*` | 소개·다운로드 페이지와 약관 `/privacy`·`/terms`(`(site)/(legal)`, 한국어만). 소개 페이지는 **영어가 기본**(`/welcome`, 운영 `sonnely.app`)이고 오른쪽 위 버튼으로 한국어(`/welcome/ko`, 운영 `sonnely.app/ko`)로 바꿔요. 문구는 `landing/copy.ts`에 두 말로 있어요. 쓰는 컴퓨터(Windows·Mac·Linux)에 맞는 받기 버튼을 크게 보여 줘요 (`landing/device.ts`). 받기 칸은 2×2로 Windows·Mac·Linux·휴대폰(준비 중)이에요. 탭 제목은 두 말 모두 "Sonnely"만 써요. 플레이어 아래 약관 링크는 `sonnely.app`으로 가요 (앱에서는 기본 브라우저로 열림) |
| `src/proxy.ts`, `src/lib/site.ts` | 주소 나누기와 플레이어를 앱에서만 열기 (`LANDING_HOST`, `APP_HOST`, `DESKTOP_COOKIE`, `landingHref`) |
| `src/app/opengraph-image.tsx`, `assets/fonts/` | 링크 공유 미리보기 그림 (로고 + "Sonnely"만). 글꼴은 `assets/fonts`에서 읽어요 (아래 함정 참고) |
| `src/lib/downloads.ts` | 설치 파일 링크: 공개 저장소 `siregon72/sonnely-releases`의 최신 Release (설치된 앱이 이 주소로 업데이트를 받아요) |
| `src/lib/desktop-version.ts` | 다운로드 화면의 "최신 버전 0.4.1": 최신 Release의 `latest.json`을 서버에서 읽어요 ("use cache", 10분). 새 버전을 내면 배포 없이 바뀌어요. 다운로드 버튼이 클라이언트 컴포넌트라 `downloads.ts`와 파일을 나눴어요 |
| `src/app/api/apple-music/token` | 개발자 토큰(JWT)을 만들어 브라우저 MusicKit에 줘요 |
| `src/lib/apple/token.ts` | 서버 전용 JWT 생성 |
| `src/lib/apple/catalog.ts` | 서버에서 카탈로그(차트·신곡·라디오 등) 불러오기. `"use cache"` + `cacheLife("hours")` |
| `src/lib/apple/library.ts` | 브라우저에서 내 보관함에 담기·좋아요·플레이리스트 만들기/담기 |
| `src/lib/apple/convert.ts` | Apple 응답 → 앱 타입(`Track`, `Station` 등, `src/lib/types.ts`) |
| `src/lib/apple/musickit-client.ts` | MusicKit 타입과 불러오기 |
| `src/lib/apple/storefront.ts` | 스토어프런트는 `kr` 고정 |
| `src/components/apple/apple-music-provider.tsx` | MusicKit 인스턴스, 연결 상태, `libraryVersion`/`libraryChanged()` (보관함이 바뀌면 다시 불러오기) |
| `src/components/apple/use-apple-api.ts` | 로그인 사용자 데이터 불러오기 훅 |
| `src/components/player/player-provider.tsx` | 재생 큐, 라디오 스테이션 재생, 다음에/나중에 재생, 다음 곡 빼기·순서 바꾸기, `notify()` (재생 막대 위 한 줄 알림) |
| `src/components/player/now-playing.tsx` | 재생 화면 틀(배경·메뉴·닫기)과 모드 고르기. 모드 5개: 기본·몰입(커버가 오른쪽으로 스며들고 가사·유리 카드가 위에 뜸, 중간 경계선 없음)·바이닐·진열대·가사 |
| `src/components/player/now-playing-layouts.tsx`, `now-playing-parts.tsx` | 모드마다의 화면 배치(layouts)와, 여러 모드가 같이 쓰는 조각: 곡 제목·재생 컨트롤·옆 칸(가사·다음 곡·곡 정보) (parts) |
| `src/components/player/shelf.tsx` | 진열대 모드(#82): 재생 목록 커버가 3D로 줄지어 서고, 끌기·휠·옆 커버 누르기로 넘기면 그 곡을 틀어요 (`jumpTo`) |
| `src/components/player/now-playing-menu.tsx` | 재생 화면 왼쪽 위 메뉴 (#73, Cider처럼 버튼 아래 뜨는 카드): 화면 모드, 가사 싱크 −/+, 전체 화면, 닫기 |
| `src/components/player/motion-artwork.tsx`, `src/app/api/apple-music/motion-artwork/[albumId]` | 움직이는 앨범 커버(#75). 메뉴에서 켜면 재생 화면 커버(기본·몰입·가사 없음 화면)가 영상으로 바뀌어요. 기본은 꺼짐. 보관함에서 튼 곡은 앨범 번호가 없어서 카탈로그 곡 번호로 앨범을 찾아요 (#76) |
| `src/components/library/library-sort.tsx` | 보관함 노래·앨범·플레이리스트의 "정렬" 메뉴(최근 추가순·오래된 순·제목순·아티스트순, #81). 탭마다 `sonnely:library-sort:<탭>`에 저장 |
| `src/components/apple/connection-lost-notice.tsx` | 연결해 두었던 Apple Music이 끊기면 화면 위쪽에 뜨는 "연결이 끊겼어요 · 다시 연결" 알림(#80). 끊김 판단은 `apple-music-provider.tsx`의 `connectionLost` |
| `src/components/player/autoplay.tsx`, `src/lib/apple/similar-tracks.ts` | 자동 재생: 재생 목록 마지막 곡을 틀기 시작하면 비슷한 곡 10개를 끝에 붙여요 (`player-provider.tsx`의 자동 재생 effect). 설정에서 끄고 켜요 (기본 켜짐). 다음 곡 목록에 "자동 재생 · 비슷한 곡" 줄이 떠요 |
| `src/components/player/sleep-timer.tsx` | 잠자기 타이머(#79). 설정에서 켜고 시각을 고르면 매일 그 시각에 재생을 멈춰요. `SleepTimer`(멈추는 부분)는 layout에, `SleepTimerSetting`은 설정 화면에 있어요 |
| `src/components/player/keyboard-shortcuts.tsx` | 어느 화면에서든 되는 키보드 단축키 (#70). 설정 화면 안내(`ShortcutsSetting`)도 여기 있어요 |
| `src/components/search-box.tsx`, `src/lib/apple/search-suggestions.ts`, `src/lib/recent-searches.ts` | 검색창 자동 완성 (#71): 최근 검색어(기기 저장 8개), Apple 추천 검색어, 바로가기 |
| `src/lib/lyrics/*`, `src/components/player/use-lyrics.ts`, `lyrics-view.tsx` | 가사 찾기(LRCLIB)·표시. 재생 화면 가사 탭과 '가사' 모드 |
| `src/lib/stored-setting.ts` | 기기에 저장하는 설정(테마·재생 화면 모드·반복/셔플·가사 싱크)을 만드는 공용 도구 |
| `src/components/player/sliders.tsx` | 재생 위치·음량 슬라이더 (재생 막대와 재생 화면이 같이 씀) |
| `src/components/library/library-actions.tsx` | 앨범·플레이리스트 머리의 "보관함에 추가" 버튼과 ⋯ 메뉴 "이름·설명 바꾸기"(내가 만든 플레이리스트만)·"보관함에서 삭제". 보관함 화면(l.·p.)에서 지우면 보관함 목록으로 돌아가요 |
| `src/components/library/edit-playlist-dialog.tsx` | 내 플레이리스트 이름·설명 바꾸는 창 |
| `src/components/collection/playlist-tracks.tsx` | 플레이리스트 곡 목록. 내 플레이리스트면 손잡이로 끌어서(위·아래 방향키도) 순서 바꾸기, ⋯ "이 플레이리스트에서 빼기" |
| `src/components/track/track-menu.tsx` | 곡 줄 끝 ⋯ 메뉴 (Base UI Menu). 보관함에 있는 곡은 "보관함에서 삭제" → 한 번 더 묻는 창(`library/remove-from-library-dialog.tsx`) |
| `src/components/intent-link.tsx` | 마우스를 올리거나 손가락을 댈 때 앨범·플레이리스트·아티스트 화면을 데이터까지 미리 받아 두는 링크. 카드와 곡 줄의 링크가 써요 |
| `src/components/sidebar/*` | 컴퓨터 화면 왼쪽 메뉴 (Apple Music 클래식 배치) |
| `src/components/bottom-tabs*.tsx` | 휴대폰 아래 탭: 홈·신곡·라디오·검색·보관함 |
| `desktop/linux/` | Linux 앱: 크롬 계열 브라우저를 앱 창(`--app`)으로 띄우는 스크립트·바로가기와 `.deb` 만들기. Tauri Linux 화면(WebKitGTK)은 Widevine 이 없어서예요 (`desktop/README.md`의 "Linux") |
| `desktop/` | Tauri 앱 (`src-tauri/src/main.rs` 창·링크, `tray.rs` 트레이 아이콘·메뉴, `prefs.rs` 창 닫기 설정, `update.rs` 자동 업데이트, `bridge.js` 창 버튼·끌기·알림, `dist/index.html` 시작·오프라인 화면, `SONNELY_URL`로 띄울 주소) |
| `docs/` | `setup-apple-music.md`(키 만들기), `deploy.md`(배포) |

## 4. 꼭 알아야 할 함정

**Next.js 16.5**
- 이 버전은 학습 데이터와 달라요. 새 API를 쓰기 전에 `node_modules/next/dist/docs/`를 확인하세요.
- 서버에서 파일을 직접 읽을 때(`readFile`) **`node_modules` 안 파일을 읽지 마세요.** pnpm은 `node_modules/<패키지>`를 바로가기(symlink)로 만드는데, Vercel 서버에는 그 바로가기가 없어서 `ENOENT`로 500이 나요. 로컬에서는 멀쩡해서 놓치기 쉬워요. 공유 그림 글꼴이 이랬어요 (#98, `assets/fonts`로 옮겨 고침).
- `cacheComponents`가 켜져 있어요. `Date.now()`나 `new Date()`는 `"use cache"` 함수 안에 넣거나 `connection()` 뒤에서만 쓸 수 있어요.

**Apple Music API**
- 에디토리얼 그룹(`/editorial`, groupings)은 개발자 토큰이면 40012 오류가 나요.
  - 그래서 신곡 화면은 Apple 신곡 플레이리스트 ID 고정값과, 차트에서 30일 안에 나온 곡으로 만들어요.
- **보관함에서 지우기**는 공식 API 에 없고, 브라우저에서 `api.music.apple.com`으로 `DELETE`를 보내면 CORS 로 막혀요.
  - 그래서 music.apple.com 웹 플레이어처럼 **우리 서버의 amp 프록시로 `DELETE /v1/me/library/songs/{보관함 아이디}`**를 보내요 (2026-12-10 사용자 요청, `removeTrackFromLibrary`). 성공하면 204예요.
  - 프록시는 `DELETE`를 `/v1/me/library/(songs|albums|playlists)/{아이디}` 하나씩에만 허용해요 (`isDeletableMePath`).
  - **플레이리스트**는 `DELETE` 한 번이면 지워져요. "즐겨찾는 노래"처럼 `canDelete: false`인 건 메뉴를 안 보여요.
  - **앨범**은 `DELETE /v1/me/library/albums/{l.xxx}`가 204를 줘도 **안 지워져요** (2026-12-10 확인). 그래서 앨범의 보관함 곡(`/albums/{id}/tracks`)을 하나씩 지워요. 곡이 다 빠지면 앨범도 사라져요 (`removeCollectionFromLibrary`).
- **플레이리스트 이름·설명 바꾸기**도 공식 API 에 없어서 같은 amp 프록시로 `PATCH /v1/me/library/playlists/{p.xxx}` `{attributes:{name, description}}`를 보내요. 204가 오고 바로 바뀌어요 (2026-12-10 확인, `editPlaylist`).
  - 프록시는 `PATCH`를 플레이리스트 하나 경로에만 받고, 몸통도 이름(1~100자)·설명(1000자까지)만 골라 새로 만들어 보내요 (`isEditableMePath`, `playlistEditBody`). 메뉴는 내가 만든(`canEdit`) 보관함 플레이리스트에만 보여요.
- **플레이리스트 곡 빼기·순서 바꾸기**는 amp 프록시로 `PUT /v1/me/library/playlists/{p.xxx}/tracks` `{data:[{id, type}, …]}`를 보내 **목록을 통째로 바꿔요** (204, 빈 목록도 돼요. 2026-12-10 확인, `editPlaylistTracks`).
  - 통째로 바꾸는 거라 곡을 잃지 않게, 보내기 직전에 Apple 쪽 목록 전체를 다시 받아 화면에 보이던 목록과 같은지 봐요. 다르면(다른 기기에서 바꿨거나 1,000곡이 넘어 다 못 불러왔으면) 보내지 않고 `PlaylistChangedError`.
  - 화면에 안 보이는 항목(뮤직비디오)은 원래 자리에 그대로 둬요. 같은 곡이 두 번 있어도 자리로 다뤄서 누른 자리 것이 빠져요.
  - `DELETE …/tracks?ids[library-songs]={i.xxx}&mode=first|all`도 되지만, 같은 곡이 여러 번 있으면 누른 자리가 아닌 첫 번째가 빠져서 쓰지 않아요.
  - 방금 담은 곡·앨범은 몇 초 동안 카탈로그가 보관함 아이디를 안 알려 줘요. 그때 지우려 하면 실패로 알려요 (지운 척하지 않아요).
  - 지우고 나서도 카탈로그 `relate=library`는 한동안 "보관함에 있음"이라고 답해요. 그래서 이번에 지운 곡은 `justRemoved`로 기억해서 메뉴·보관함 목록에서 바로 빼요.
  - **보관함·추천 등 `/v1/me` 읽기**는 공식 MusicKit `/v1/me`가 500일 때가 있어서, Cider처럼 `amp-api.music.apple.com` + 웹 플레이어 토큰(AMPWebPlay)으로 서버 프록시해요 (`/api/apple-music/me/...`). MusicKit configure(`/api/apple-music/token`)는 **공식 `.p8` 키**를 유지해요. CDN MusicKit에 AMPWebPlay를 넣으면 `isAuthorized`만 되고 `musicUserToken`이 비는 경우가 있어요.
  - 보관함 목록은 **첫 페이지(25)를 바로 그리고** 나머지는 100개씩 이어 붙어요. 메모리 캐시(`me-cache.ts`)·연결 직후 예열·같은 key 요청 합치기·90초 신선 캐시 생략으로 탭 이동이 가벼워요. 긴 곡 목록은 DOM도 80개씩 나눠 그려요.
  - 다 받은 보관함 목록은 **기기(localStorage `sonnely:me-cache:*`)에도 저장**해서, 새로 고쳐도 바로 보여 주고 뒤에서 새로 받아요. 새로 받는 동안에는 저장해 둔 목록을 그대로 두었다가 다 받으면 한 번에 바꿔요 (25개로 줄었다 늘어나는 깜빡임 방지). 기기 저장분은 연결을 끊거나 인증이 깨졌을 때만 지워요 (`clearMeCache({ forgetDevice: true })`).
  - Next 16 `partialPrefetching`에서 보통 `Link`는 화면 뼈대만 미리 받아요. 앨범·플레이리스트·아티스트는 처음 열 때 0.7~1.2초 걸려서, `IntentLink`가 마우스를 올릴 때 `router.prefetch(href, { kind: "full" })`로 데이터까지 받아요. 보이는 카드마다 하지 않는 건 서버 부담 때문이에요. 미리 받기는 **배포(빌드) 모드에서만** 돼요. 개발 서버는 처음 여는 화면을 그때 컴파일해서 원래 느려요.
  - 예열은 첫 페이지만 받고 끝나요(`completeOnFinish: false`). 예열 중에 보관함을 열면 그 요청에 합류하는데, 예전에는 거기서 끝나 **25개에서 멈췄어요.** 이제 합류한 요청이 예열뿐이면 끝난 뒤 이어서 전부 받아요 (#69, `Inflight.partial`).
  - **움직이는 커버(`editorialVideo`)도 공식 키로는 안 와요** (Midnights·차트 앨범 40개 모두 빈 값). 그래서 같은 웹 플레이어 토큰으로 서버에서 `amp-api …/v1/catalog/kr/albums/{id}?extend=editorialVideo`를 물어보고, 영상 주소만 내려 줘요 (로그인 정보는 안 보내요, 서버 메모리에 하루 캐시).
  - 2026-12-09 차트·인기 가수 앨범 113개 중 36개에 있었고, 모두 정사각형(`motionDetailSquare`)과 세로(`motionDetailTall`) 영상이 같이 있었어요. 우리는 정사각형만 써요.
  - 영상은 **앨범마다** 따로예요. 같은 곡이라도 싱글(APT.)에는 없고 정규 앨범(rosie)에는 있을 수 있어요.
  - **보관함에서 튼 곡은 `albumId`가 비어 있어요** (보관함 노래·보관함 앨범·내 플레이리스트는 `include=catalog` 없이 받아서). 그래서 `motion-artwork.tsx`가 카탈로그 곡 번호로 `/v1/catalog/kr/songs/{id}`를 물어 앨범을 찾아요 (#76). 카탈로그 번호가 없는 곡(직접 올린 곡)은 그림 커버 그대로예요.
  - 영상은 HLS(m3u8)예요. **크롬은 `canPlayType`이 "maybe"인데 실제로는 오류 4로 못 틀어서** hls.js(MSE)를 먼저 쓰고, MSE가 없는 아이폰 사파리만 기본 재생기로 틀어요.
  - amp가 `50001 Service failure: Cloud Library`를 주면 Apple 쪽 클라우드 보관함 장애예요. 그때는 연결·재생만 유지하고, 보관함 목록은 재시도 UI로 남겨요.
- **진열대 모드(#82)**는 `queue`/`queueIndex`를 그대로 보여 줘요. 넘기면 `pending`에 목표 자리를 두고 `jumpTo`를 불러서, MusicKit이 곡을 바꿀 때까지 커버가 되돌아가지 않게 해요 (5초 안에 안 바뀌면 풀어요). 놓을 때는 state가 아니라 `gesture.offset`을 읽어요 (빠른 끌기는 다시 그리기 전에 놓여요). 라디오를 듣는 중에는 지금 곡 하나만 보이고 넘길 수 없어요. 바닥 반사는 `-webkit-box-reflect`라서 Firefox에서는 안 보여요.
  - 랙 줄이기: 커버 묶음(`ShelfStage`)은 `memo`라서 재생 시간이 흘러도 다시 그리지 않아요. 끄는 동안에는 React state 대신 `requestAnimationFrame`에서 커버 `style.transform`을 바로 바꿔요 (`layout(center)`). 옆 커버 어둡게는 `filter: brightness` 대신 검은 막의 투명도(`--dim`)이고, 반사는 가운데 근처 커버에만 줘요. 아래 제목은 가운데에 온 곡이 바뀔 때만 다시 그려요 (`onBrowse`). 이 바꾸기로 끄는 중 평균 프레임이 31.8ms → 22ms가 됐어요. 테스트 브라우저는 빈 화면에서 점 하나 움직여도 30프레임이라 더는 못 쟀어요.
- **보관함 정렬(#81)**은 받아 온 목록(최대 500개)을 브라우저에서 정렬해요. 날짜순은 Apple이 주는 `attributes.dateAdded`를 써요. 공식 문서에는 보관함 앨범·플레이리스트에만 있고 노래에는 없어서, 목록에 날짜가 하나도 없으면 날짜순 선택지를 숨기고 제목순으로 보여 줘요. 로그인한 상태로 실제로 날짜가 오는지는 아직 못 봤어요.
- **연결 끊김 알림(#80)**은 이 기기에서 연결해 둔 적이 있을 때만 떠요 (`localStorage`의 `sonnely:apple-connected`, 직접 연결 해제하면 지워요). 뜨는 때: 앱을 켰는데 연결이 풀려 있을 때, `authorizationStatusDidChange`로 풀렸을 때, 보관함 로더·재생에서 401/403이 났을 때(`reportAuthError`가 `probeLibraryAccess`로 한 번 더 확인해요). 직접 해제·다시 연결 중에는 `leavingRef`로 안 띄워요.
- 보관함에 담은 직후 몇 초 동안은 `relate=library`가 "없음"으로 와요. `library.ts`의 `justAdded`가 이걸 메워요.
- **좋아요를 누르면 그 곡이 보관함에도 들어가요.** 좋아요를 취소해도 보관함에서 빠지지 않아요.
- **가사는 Apple에서 못 받아요.** `/songs/{id}/lyrics`는 외부 앱 토큰이면 400이에요. 그래서 공개 가사 모음 LRCLIB(키 없음, 브라우저에서 바로 호출)에서 곡 이름·아티스트·길이(±3초)로 찾고, 못 찾으면 Apple에서 영어 이름(아일릿 → ILLIT)을 받아 다시 찾고, 마지막엔 제목+가수 자유 검색을 해요. **영어 이름은 `l=en-GB`로 물어야 해요** (한국 스토어는 `en-US`를 무시하고 한국어 이름을 줘요). LRCLIB은 요청이 몰리면 429를 줘서 `Retry-After`만큼 기다렸다 다시 해요. 2026-12-09 기준 한국 인기곡 100곡 중 97곡을 찾아요.
- 쓰기 요청은 `music.api.music(path, query, { fetchOptions: { method, body } })`로 보내요.
- 사용자의 실제 Apple Music 계정을 바꾸는 테스트는 API로 되돌릴 수 없어요. 보관함 추가, 플레이리스트 만들기가 그래요. **테스트 전에 꼭 사용자에게 물어보세요.** 좋아요/취소는 되돌릴 수 있어요.

**재생**
- 연결 안 한 사용자는 30초 미리듣기만 돼요.
- 라이브 라디오(Apple Music 1 등)는 Widevine이 필요해요. 그래서 **컴퓨터 앱에서만** 나오고, 일반 브라우저 미리보기에서는 `CONTENT_UNSUPPORTED`가 나요.
- 라이브 스테이션일 때는 다음/이전/탐색/셔플/반복을 막아 뒀어요.
- Claude 미리보기 창처럼 Widevine이 없는 브라우저는 연결해도 30초 미리듣기만 나와요. 그때 가사는 시간을 맞추지 않고 줄글로 보여줘요.
- 가사 화면(#65): 비활성은 작고 옅게, **지금 줄만 키워요**. 위·아래 잔상 줄 수는 같게(최대 4줄, 가사 모드는 더 강하게 한 줄 강조). **가사 모드**는 가로·세로 가운데 정렬. 스크롤은 expo-out (`lyrics-view.tsx`). LRC 빈 타임스탬프·절 사이 공백은 `spacer`로 간주 여백. **첫 가사 전 긴 반주**(약 2.2초 이상)는 `···`만 보여 줘요. LRCLIB은 줄 단위 시간이 많아서 단어 시간은 `timeWords`로 추정해요.
- 가사 싱크는 재생 화면 **왼쪽 위 메뉴**에서 0.1초씩 맞춰요 (#73, `lyrics-delay.ts`, 기기에 저장, 기본값 0초). 블루투스 이어폰 지연용이에요. 시간이 맞춰진 가사가 있는 곡에서만 보여요. 예전 가사 오른쪽 위 −/+ 버튼은 없앴어요.
- 가사 줄 너비는 **칸 너비 ÷ 지금 줄 배율**까지만 써요 (#72, `LINE_MAX_WIDTH`). 지금 줄은 가사 모드 1.5배, 몰입·기본 1.38배로 커지는데, 줄이 칸만큼 넓으면 양옆이 잘려요. `lineMotion`의 배율을 바꾸면 `LINE_MAX_WIDTH`도 같이 바꿔야 해요.
- 지금 가사 줄의 **빛**은 단어마다 같은 글자를 흐리게 뒤에 깔아서 만들어요 (`.np-glow::before`, `data-glow`). `text-shadow`는 쓰지 마세요: 단어 글자가 투명(차오르는 그라데이션)이라 그림자가 글자 위를 덮어 뿌옇게 보여요. 가사 칸은 `-mx-6 px-6`로 양옆을 넓혀 빛이 칸 경계에서 잘리지 않게 했어요. 줄에 `will-change: transform`을 넣으면 1배로 그린 글자를 늘려 커진 줄이 흐려져요 (2026-12-10).
- 가사 줄(버튼)은 마우스로 눌러도 초점이 남지 않고, 가사 칸 안에서는 방향키 스크롤을 막아요 (#72). 그래야 줄을 누른 뒤 방향키가 칸을 밀지 않고 단축키(10초 이동)로 가요.
- **로그인 전에는 `music.previewOnly = true`로 둬요** (#55, `musickit-client.ts`). 안 그러면 MusicKit이 로그인 안 한 사람의 지역을 미국으로 보고 한국 스토어와 다르다며 `CONTENT_EQUIVALENT`로 재생을 막아요. 연결 상태가 바뀌면 자동으로 다시 맞춰요.
- 미리듣기는 30초가 끝나도 MusicKit이 다음 곡으로 안 넘어가요. `player-provider.tsx`의 `onPreviewEnded`가 반복 설정에 맞춰 직접 다음 곡을 틀어요 (#56).
- **곡을 누르고 소리가 나기까지** 처음 트는 곡은 2~7초 걸려요 (2026-12-10 측정). 대부분 Apple 쪽 시간이에요: 첫 재생 때 MusicKit 이 `/v1/me/account`를 확인하고, 그 곡 파일(aod-ssl)을 처음 받을 때 1~2초씩 걸려요. 계정 확인·연결을 미리 해 두는 건 효과가 없었어요. 그래서 누르면 바로 도는 표시(`loading`)를 보여 주고, 불러오는 중에 같은 곡·재생 버튼을 또 누르면 무시해요. 예전에는 그 두 번째 누름이 일시정지가 되어 "눌렀는데 멈춰 있는" 상태가 됐어요. 20초가 지나도 안 나오면 풀어요.
  - **더 알아낸 것 (2026-12-10, CDP로 요청마다 잼):** 곡 하나를 틀 때 MusicKit은 `/v1/me/account`(첫 재생만) → `webPlayback`(재생 정보, 서버 약 0.9초) → `widevineCert`(첫 재생만, 약 0.7초) → `acquireWebPlaybackLicense`(약 0.75초) → 음악 파일 순서로 요청해요. Apple 서버 시간만 합쳐 1.5~2.5초가 바닥이에요.
  - 이 집 인터넷에서는 `play.itunes.apple.com`·`aod-ssl.itunes.apple.com`과 **새 연결(TLS)을 맺는 데 2~5초**가 걸리거나 실패해요 (Windows curl·WSL openssl 둘 다. 다른 Apple 서버는 0.2초). 게다가 **10초쯤 조용하면 연결이 말없이 끊겨서**, 그다음 요청은 "Failed to fetch"로 실패해요.
  - 그래서 `lib/apple/keep-warm.ts`가 5초마다 작은 요청(widevineCert GET, 쿠키 없이)을 보내 연결을 살려 둬요. 음악 파일 서버(aod-ssl) HEAD 는 차이가 없고 403 이 콘솔에 쌓여서 뺐어요. Apple Music 연결돼 있고 창이 보이거나 재생 중일 때만, 10분 넘게 가만히 있으면 멈춰요. 쿠키 없이(`credentials: "omit"`) 보내야 MusicKit 요청과 같은 연결을 써요. 루트 HEAD는 play 서버 연결을 살리지 못했어요.
  - **VPN:** 2026-12-10 느렸던 진짜 원인은 ProtonVPN(일본 출구)이었어요. play.itunes 연결이 2~5초·실패 → WARP(한국 출구)로 바꾸니 0.07~0.25초, 누르고 소리까지 4~10초 → 2.3~2.7초. 사용자가 느리다고 하면 VPN부터 확인하세요 (`Find-NetRoute`로 Apple IP가 어느 어댑터로 나가는지).
  - **마우스 올리면 미리 준비:** `lib/apple/prepare.ts`. 곡 줄에 150ms 마우스를 올려 두면 `music._services.mediaItemPlayback.prepareToPlay(new MusicKit.MediaItem(..))`로 재생 정보를 미리 받아 두고, 누르면 그 MediaItem 을 setQueue 에 넣어요 (공개 API 아님, 없어지면 조용히 예전처럼). 실제 앱에서 2.4초 → 2.2초 정도. 남은 2초는 DRM 준비·라이선스·첫 음악 조각이라 MusicKit 안이에요. `mk-hlsjs-item-preloading` dev flag(localStorage)는 켜도 차이 없었어요.
  - **MusicKit 자체 오류 창:** 재생 오류 때 MusicKit이 화면 전체를 막는 `#musickit-dialog`("Failed to fetch")를 띄워요. 닫기 전에는 아무것도 못 눌러요. `configure({ suppressErrorDialog: true })`로 꺼 두고, 오류는 `mediaPlaybackError`로 받아 우리 알림으로 보여 줘요.
- **Linux 앱 시험**은 Windows의 WSL(Ubuntu)에서 했어요 (2026-12-10). WSL 안에 Google Chrome과 `sonnely` 패키지가 깔려 있어요 (시험용 크롬 프로필은 지웠어요).
  - `sudo`가 비밀번호를 물어서, 설치 같은 건 `wsl -d Ubuntu -u root`로 해요.
  - 화면 앱은 `wsl` 명령이 끝나면 WSL 이 꺼지면서 같이 죽어요. 백그라운드로 `wsl ... -- bash -lc 'exec sonnely --remote-debugging-port=9334'`처럼 띄워 둬요.
  - 원격 디버깅 포트는 Windows 쪽에서 안 열려요. WSL 안에서 파이썬으로 CDP 에 붙어서 확인했어요.
- **자동 재생**은 Apple 추천 API(`/v1/me/...`)가 로그인해야 돼서, 개발자 토큰으로 되는 `artists/{id}?views=similar-artists,top-songs` → `artists?ids=…&views=top-songs` 두 번으로 비슷한 아티스트의 인기곡을 골라요. 이미 목록에 있는 곡은 빼고, 아티스트가 번갈아 나오게 섞어요. 라디오·반복 중에는 안 붙여요. 붙인 곡의 마지막에 오면 그 곡을 씨앗으로 또 붙여요. 미리듣기에서도 돼요.
- 다음에/나중에 재생은 공개 API `playNext`/`playLater`를 써요. 다음 곡 빼기·순서 바꾸기는 문서에 없는 `queue.splice`를 써요 (`queue.remove`는 deprecated). 라디오를 듣는 중에는 다음 곡을 정할 수 없어요.
- 다음 곡 목록의 순서 바꾸기는 HTML5 드래그 앤 드롭이에요. 자동화 도구의 마우스 끌기로는 안 움직여서, 테스트할 때는 `DragEvent`를 직접 보내야 해요.
- 공식 MusicKit 키로 `/v1/me/library`가 500이어도 전곡 재생은 되는 경우가 있어요 (2026-12-09). 그때 보관함 목록은 amp 프록시로 읽어요.
- MusicKit `currentPlaybackTime`은 정수 초예요. 가사 화면은 MusicKit의 오디오 요소(`#apple-music-player`)의 `currentTime`을 0.1초마다 읽어요.
- 곡을 누를 때 `setQueue`의 `startWith`는 **곡 아이디**로 넣어요. 숫자 인덱스만 쓰면(또는 `indexOf`가 -1→0이 되면) 목록 맨 앞 곡이 틀어질 수 있어요. `knownRef`에는 보관함·카탈로그 아이디를 같이 기억해요.
- **MusicKit은 `setQueue` 한 번에 같은 곡이 두 번 있으면 하나를 빼요** ([A, B, A] → [B, A]). 끝에 붙이는 `playLater`는 같은 곡도 받아 줘요. 그래서 같은 곡이 있는 목록은 겹치지 않는 묶음으로 나눠 첫 묶음은 `setQueue`, 나머지는 `playLater`로 붙이고, 누른 자리가 뒤쪽이면 `changeToMediaAtIndex`로 옮겨요 (#78, `splitRepeats`). 플레이리스트·보관함 줄은 `TrackRow`에 `position`(줄 번호)을 넘겨서 누른 자리를 정확히 알아요. 같은 곡 두 줄 중 지금 틀고 있는 자리만 강조해요.

**UI**
- 키보드 단축키(#70): 스페이스 재생/정지, ←/→ 10초, Shift+←/→ 이전/다음 곡, Shift+↑/↓ 음량, M(ㅡ) 음소거, `/` 검색. 글자를 치는 중·한글 조합 중·Ctrl/Alt/⌘와 같이 누를 때는 건너뛰고, 버튼·링크·슬라이더·메뉴에 초점이 있으면 스페이스·방향키는 그 요소에 맡겨요. 다른 코드가 `preventDefault`한 키도 건너뛰어요. Ctrl+F는 브라우저 찾기와 겹쳐서 안 써요.
- 잠자기 타이머(#79)는 매일 반복이에요 (켜 둔 동안). 남은 시간이 길면 1분마다 다시 재서, 백그라운드 탭·컴퓨터 시계 변경에도 정각에 멈춰요. 컴퓨터가 잠들었다 30분 넘게 지나 깨어나면 멈추지 않고 다음 날로 넘겨요. 탭이 열려 있어야 해요.
- 설정의 켜기/끄기 한 줄은 `SettingsSwitchRow`(`settings-ui.tsx`)를 써요.
- 재생 화면의 Esc 닫기는 메뉴 안에서 누른 Esc를 건너뛰어요 (`data-np-menu`). 메뉴가 닫히는 애니메이션(0.15초) 중에 누른 Esc도 메뉴 쪽이 먹어요.
- 검색창은 클라이언트 컴포넌트예요(#71). **서버 화면이 클라이언트 파일에서 상수를 가져오면 값이 아니라 참조가 와요.** 그래서 `SEARCH_MAX_LENGTH`는 `src/lib/search.ts`에 따로 뒀어요 (안 그러면 검색어가 빈 글자로 잘려 결과가 안 나와요).
- 검색 추천은 `/v1/catalog/kr/search/suggestions?kinds=terms,topResults`예요. 추천 검색어는 Apple이 **최대 3개**만 줘요. 0.18초 멈추면 물어보고, 같은 글자는 다시 묻지 않아요. 곡 바로가기는 바로 재생하고, 최근 검색에는 친 글자 대신 고른 이름을 남겨요.
- Base UI Menu는 닫힘 애니메이션이 끝나야 정리돼요. 브라우저 탭이 백그라운드(화면 밖)면 멈춘 것처럼 보이는데 버그가 아니에요.
- 뒤로·앞으로 버튼(`history-buttons.tsx`)은 Navigation API 이벤트에서 바로 setState 하면 안 돼요. Next 라우터가 `useInsertionEffect` 안에서 `pushState`를 불러서 React 오류가 나요 (#49에서 마이크로태스크로 미뤄 고침).
- 곡 목록 그리드는 `grid-cols-1`을 꼭 넣어요. 안 넣으면 긴 제목이 휴대폰에서 화면을 옆으로 넘쳐요 (#49).

## 5. 작업 규칙 (사용자와 정한 것)

- **답변은 한국어로만.** 화면 문구도 한국어 해요체예요 ("~했어요", "~해 주세요").
- **기능 하나 = 브랜치 하나 = PR 하나.**
  - 기능을 만들다 다른 버그를 찾으면 그 버그는 main에서 새 브랜치를 따서 따로 PR로 내요 (2026-12-09 사용자 확인).
  - 브랜치 이름은 `feat/…`, `fix/…`, `chore/…`, `docs/…`.
  - 같은 파일을 건드리는 PR은 앞 브랜치 위에 쌓고, PR 본문에 머지 순서를 적어요.
- **머지는 사용자가 하라고 할 때만** 해요.
  - 예외: Grok(다른 AI)이 올린 점검 PR은 Claude가 검토해서 머지할지 정해요. Claude가 직접 만든 PR은 여전히 사용자가 하라고 할 때만 머지해요.
- 커밋 메시지는 **한국어**로, 무엇을 왜 바꿨는지 짧게 써요.
- 비밀값(.p8 키, Key ID, Team ID, 비밀번호, 토큰)은 `.env.local`, Vercel 환경변수, 사용자 입력에만 있어요. 채팅이나 코드에 쓰지 마세요.
- 계정 만들기, 폼 제출, 결제, 계정 설정 변경은 사용자가 직접 해요. 비밀번호도 사용자가 직접 입력해요.
- **디자인**
  - 새 화면이나 큰 디자인 변경은 먼저 이미지 시안(2~3개)을 보여 주고 고르게 해요.
  - 사용자는 "AI가 만든 티 나는" UI를 싫어해요: 과한 그라데이션, 이모지, 둥근 카드 남발.
  - 기준은 **Apple Music 앱**이에요. 흰/검정 테마, 로고는 단색 이퀄라이저 막대 + "Sonnely"예요.
- 사용자에게 설명할 때는 쉬운 말로, 결과 위주로 해요.

## 6. 지금까지 한 것 (요약)

- Apple Music 전환(#34), 셔플·반복(#35), 컴퓨터 앱(#36), 클래식 배치(#37), 이름 변경 Sonnely(#38)
- 스토어프런트·재생 수정(#41, #42), 컴퓨터 앱 VMP 서명(#43)
- 신곡 화면(#44), 라디오(#45), 곡 ⋯ 메뉴: 보관함·좋아요·플레이리스트 담기(#46), loop 이름 정리(#47), 전체 점검 수정(#49), 홈에 라디오 스테이션 보이기(#50), 가사(#51)
- 코드 정리(#52), 몰입 모드 새 디자인(#53), 다음에/나중에 재생 + 다음 곡 빼기·순서 바꾸기(#54)
- 연결 안 했을 때 미리듣기 재생 수정(#55), 미리듣기 끝나면 다음 곡(#56), 없는 페이지 탭 제목(#57)
- Grok 점검 PR: 차트·검색 아티스트 링크(#59), 빈 검색 화면 제목(#60), E 배지 접근성(#61)
- amp 보관함 프록시(#63), 보관함 점진 로딩·캐시(#64), 가사 스크롤·반주·가운데 정렬·재생 startWith 아이디 수정(#65). 수면/프리즘/성좌 모드 시안은 만들었다가 **전부 삭제**(#66 닫음)
- 보관함 25개 멈춤 수정(#69), 키보드 단축키(#70), 검색어 자동 완성(#71), 가사 방향키·양옆 잘림 수정(#72), 재생 화면 왼쪽 위 메뉴(#73), 인수인계 정리(#74), 움직이는 커버(#75), 보관함 곡 움직이는 커버 수정(#76), 같은 곡 두 줄 재생 위치 수정(#78), 잠자기 타이머(#79), 연결 끊김 알림(#80)
- 보관함 정렬(#81), 진열대 모드(#82), 화면 이동·보관함 빠르게 / 진열대 랙 줄이기 / 코드 정리(재생 화면 파일 나누기, 안 쓰는 export 지우기) — 2026-12-09
- 컴퓨터 앱을 castlabs Electron → Tauri 2로 (#90, 머지). Windows·Mac(친구 Mac) 전곡 재생 확인 — 2026-12-09
- `sonnely.app` 소개·다운로드 페이지, 플레이어는 `app.sonnely.app`, 플레이어는 컴퓨터 앱 안에서만 열기(#91), 컴퓨터 앱 자동 업데이트(#92) — 2026-12-10
- **컴퓨터 앱 v0.3.1 첫 배포** (`siregon72/sonnely-releases`). Windows에서 실제 Release로 자동 업데이트 확인 — 2026-12-10
- 소개 페이지: 가짜 재생 화면 빼기(#93), 영어 기본 + 오른쪽 위 한국어 버튼(#94), 탭 제목 "Sonnely"만(#95), 공유 그림은 로고와 이름만(#96), Linux "준비 중" 칸(#97), 공유 그림 운영 500 고침(#98) — 2026-12-10
- 자동 재생: 다음 곡이 다 떨어지면 비슷한 곡 이어 틀기(#100) — 2026-12-10
- Linux 앱: Tauri 대신 크롬 앱 창(`desktop/linux`, `.deb`) (#101) — 2026-12-10. WSL Ubuntu에서 로그인 후 전곡 재생·자동 재생·다음 곡 넘어가기 확인
- **컴퓨터 앱 v0.3.2 배포** (Windows exe, Mac dmg, Linux deb). 소개 페이지 받기 칸 Linux가 살아남 — 2026-12-10
- 곡을 누르면 바로 불러오는 중 표시, 불러오는 중에 또 눌러도 일시정지 안 되게(#102) — 2026-12-10

## 7. 다음 할 일 (사용자가 정한 순서)

0. ~~첫 배포판 내기~~: 2026-12-10에 끝났어요.
   - v0.3.1을 `siregon72/sonnely-releases`에 올렸어요 (Windows exe, Mac dmg, `Sonnely-Mac.app.tar.gz`, `latest.json`과 서명).
   - 확인한 것: 소개 페이지 받기 버튼, 앱에서 플레이어 열림, 일반 브라우저로 `app.sonnely.app`을 열면 `sonnely.app`으로 감,
     Windows 자동 업데이트(0.3.0 시험 앱 → 실제 Release의 0.3.1을 받고 알림 → 창 닫으면 조용히 설치 → 다시 켜면 "업데이트됐어요" 알림).
   - 다음 버전 내는 법: `desktop/README.md`의 "업데이트" (버전 네 곳 올리기 → main에서 `v` 태그).
     서명 키 원본은 사용자 컴퓨터 `~/.tauri/sonnely-updater.key`예요. **절대 출력·커밋하지 마세요.** 잃어버리면 설치된 앱이 더는 자동 업데이트를 못 받아요.
   - 시험할 때 버전을 내려 설치하면(0.3.1 → 0.3.0) "업데이트됐어요" 알림이 한 번 떠요. 실제 사용자에겐 안 생기는 일이라 그대로 뒀어요.

0-1. **남은 것 (2026-12-10 기준)**
   - 사용자가 할 것
     - Mac(친구 Mac)에서 화면 확인: 창 위 신호등 버튼 위치, 창 끌기. 그리고 Mac 자동 업데이트(0.3.1 → 0.3.2, `download_and_install`, 다음에 켤 때 바뀜) 확인. **Mac 자동 업데이트는 아직 아무도 확인하지 않았어요.**
   - 사용자에게 먼저 물어볼 것
     - 코드 서명 (Windows SmartScreen 경고, macOS "그래도 열기" 없애기). 돈이 들어요.

1. ~~전체 점검(QA)~~: #49에서 끝냈어요. 모든 화면을 휴대폰(390px)·컴퓨터(1280px) 너비로 봤고 콘솔 오류는 없었어요. 연결 안 한 상태의 점검도 끝냈어요 (#56, #57에서 고침).
2. ~~홈 추천·최근 재생에 라디오 스테이션 보이기~~: #50에서 끝냈어요. 보관함 > 최근 추가된 항목은 아직 스테이션을 걸러내요.
3. **배포 + 컴퓨터 앱 (2026-12-09 다시 하기로 함)**: 사용자가 `sonnely.app` 도메인을 Cloudflare에서 샀어요.
   - 서버는 Vercel(무료)에 올리고 `sonnely.app`을 연결해요. 컴퓨터 앱도 서버가 있어야 돼요 (.p8 키·보관함 중계가 서버에 있어서).
   - 설치 파일: GitHub Actions `컴퓨터 앱 빌드`(`.github/workflows/desktop.yml`)가 Windows exe(약 2MB)·Mac universal dmg를 만들어요.
     `v` 태그를 올리면 공개 저장소 `siregon72/sonnely-releases` Release에 올리고, 설치된 앱은 그 `latest.json`으로 자동 업데이트해요 (0.3.1부터).
     Secrets: `RELEASES_TOKEN`(sonnely-releases 쓰기), `TAURI_SIGNING_PRIVATE_KEY`(업데이트 서명, 사용자 컴퓨터 `~/.tauri/sonnely-updater.key`). 순서는 `desktop/README.md`의 "업데이트".
     배포용 앱은 `https://app.sonnely.app`을 띄워요. 코드 서명 인증서가 없어서 Windows SmartScreen 경고, macOS "그래도 열기"가 필요해요.
     Mac 전곡 재생은 확인했어요 (2026-12-09). 남은 것은 위 0-1번이에요.
   - 유료 판매는 보류: Apple이 "Apple Music 이용에 돈을 받거나 간접적으로 돈 벌기"를 막아요 (포럼 답변). 사용자에게 설명했고, 돈은 나중에 아티스트 업로드 쪽에서 버는 안을 제안했어요.
4. **Apple Music 다시 연결해서 확인**: Apple 로그인 페이지가 살아나면 사용자가 직접 연결하고, 전곡 재생·보관함·가사 싱크가 되는지 봐요.
   - 움직이는 커버도 로그인한 상태로 **보관함**과 **라디오**에서 튼 곡을 봐야 해요. 둘 다 로그인이 필요해서 AI 테스트 브라우저로는 못 봤어요 (앨범·차트·아티스트·플레이리스트·검색은 #76에서 확인).
   - 아이폰 사파리에서 움직이는 커버(기본 재생기 경로)도 아직 아무도 확인하지 않았어요.

**제안만 해 둔 것 (사용자가 아직 안 고름, 먼저 물어보고 하세요)**
- 보관함 > 최근 추가된 항목에 라디오 스테이션 보이기

나중에 할 수도 있는 것: Last.fm 스크로블(보류).

**하지 않기로 한 것 (사용자가 다시 꺼내기 전엔 제안하지 마세요)**
- 스포티파이·유튜브 뮤직 플레이리스트 동기화 플랫폼
- 청취 기록·통계 화면 (보관함 > 최근 들은 곡이면 충분)
- PWA 설치
- 브라우저(웹)에서 듣기: 플레이어는 컴퓨터 앱에서만 열려요 (2026-12-10). 휴대폰 앱은 사용자가 나중에 하자고 할 때 해요
- Electron·castlabs로 되돌리기
- 미니 플레이어(웹 Picture-in-Picture 포함), Discord 상태 표시 ("일단 하지 말자", 2026-12-09)
