# Apple Music API 경계 (공식 / 비공식)

Sonnely는 **공식 MusicKit**과, 필요 시에만 **웹 플레이어용 amp-api 경로**를 씁니다.
기여자·포크 운영자는 이 경계를 알고 있어야 합니다.

## 공식 (권장 경로)

| 용도 | 경로 |
| --- | --- |
| 개발자 토큰 발급 | 서버 `APPLE_*` → `/api/apple-music/token` → MusicKit `configure` |
| 차트·검색·카탈로그 | `api.music.apple.com` (서버 catalog) / MusicKit `api.music` |
| 재생·로그인 | MusicKit JS (브라우저 ↔ Apple) |
| 보관함 **읽기** | 가능하면 MusicKit `api.music('/v1/me/...')` (토큰이 우리 서버를 안 거침) |

로컬 실행에는 [Apple Developer Program](https://developer.apple.com/programs/) MusicKit 키가 필요합니다 (`docs/setup-apple-music.md`).

## 비공식 / 중계 (최소화)

| 용도 | 왜 |
| --- | --- |
| 보관함 읽기 **폴백** | 공식 `/v1/me`가 5xx 나는 경우가 있어 `/api/apple-music/me` → `amp-api.music.apple.com` |
| 보관함 **삭제·수정** | 공식 MusicKit API에 없어 웹 플레이어와 같은 amp 경로 + 서버 프록시 (브라우저 CORS) |
| 모션 커버 | 공식 키로 `editorialVideo`가 안 옴 → amp 카탈로그 (로그인 토큰 없음) |
| 가사 | 공식 키로는 가사를 안 줌(400) → `/api/apple-music/lyrics/{곡}` → amp `syllable-lyrics`·`lyrics` (구독 사용자 토큰 필요). 못 받으면 LRCLIB |

코드: `src/lib/apple/me-client.ts`, `src/lib/apple/amp-fetch.ts`, `src/app/api/apple-music/me/`.

### 운영·보안 규칙

- `Music-User-Token`을 DB·파일·일반 로그에 넣지 마세요.
- `/api/apple-music/*` 는 Origin 허용 목록(플레이어·로컬·미리보기) + 운영에서는 `sonnely-desktop` 쿠키 + rate limit + `/me` path allowlist.
- 소개 도메인(`sonnely.app`) Origin으로는 API를 부르지 못하게 막아 두었어요.
- 새 amp 경로를 추가하기 전에 이슈로 합의하세요. 면적이 넓어질수록 Apple 약관·계정 리스크가 커집니다.

## 리스크 (숨기지 않음)

- Apple 개발자/MusicKit·서비스 약관과 충돌할 수 있습니다. 키가 막히거나 개발자 계정이 제한될 **가능성이 있습니다**.
- 오픈소스라고 해서 약관 리스크가 사라지지 않습니다.
- 기여자가 플레이어 전체를 돌리려면 유료 Developer Program이 필요합니다. 키 없이 UI·문서·가사 등은 가능합니다 (`CONTRIBUTING.md`).

개인정보 처리(토큰이 서버를 거치는 경우)는 `개인정보처리방침`에 맞춰 두었습니다.
