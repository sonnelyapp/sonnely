# Sonnely

> 소리가 머무는 곳.

Apple Music을 연결해서 차트, 검색, 내 보관함을 예쁜 재생 화면으로 듣는 웹 음악 플레이어예요.
(Cider처럼 Apple Music을 다른 모습으로 듣는 앱. Apple과 제휴한 서비스는 아니에요.)

## 기능

- **홈**: 한국 Apple Music 인기 곡·앨범·플레이리스트, 연결하면 최근 재생
- **차트**: 인기 곡 100
- **검색**: 곡, 앨범, 아티스트, 플레이리스트
- **앨범 · 아티스트 · 플레이리스트** 페이지
- **보관함**: 최근 들은 곡, 내 플레이리스트, 앨범, 노래 (Apple ID 연결 필요)
- **신곡 · 라디오**: Apple Music 신곡 플레이리스트와 최근 30일 신곡, 생방송·장르 스테이션
- **곡 ⋯ 메뉴**: 보관함에 추가, 좋아요, 플레이리스트에 담기
- **재생 화면 모드**: 기본 / 몰입 / 바이닐 / 가사
- **가사**: 노래에 맞춰 단어마다 차오르는 가사 (LRCLIB), 싱크 조절
- **잠금화면 · 이어폰 · 미디어 키** 조작
- **화면 모드**: 시스템 / 라이트 / 다크

Apple ID를 연결하지 않으면 곡마다 30초 미리듣기만 돼요. 전곡 재생은 Apple Music 구독이 필요해요.

## 기술 스택

| 영역 | 선택 |
|---|---|
| 웹 | Next.js + TypeScript |
| 디자인 | Tailwind CSS + shadcn/ui |
| 음악 | Apple MusicKit JS v3 + Apple Music API |
| 배포 | Vercel |

## 시작하기

1. `docs/setup-apple-music.md`대로 Apple Music 키를 만들어 `.env.local`에 넣어요.
2. `pnpm install` 후 `pnpm dev`

## 라이선스

[GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0-only)

자유롭게 쓰고 고치고 나눠도 돼요. 대신 고친 버전을 나눠 주거나 **서버로 운영해서 다른 사람이 쓰게 하면**,
그 소스 코드도 같은 라이선스로 공개해야 해요.

Apple, Apple Music, MusicKit은 Apple Inc.의 상표예요. Sonnely는 Apple과 관계없는 개인 프로젝트예요.
