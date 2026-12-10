# 배포 가이드 (Vercel)

Sonnely를 인터넷에 공개하는 순서예요. 처음에는 Vercel이 무료로 주는 주소(`xxx.vercel.app`)로 열고,
도메인은 나중에 연결해도 돼요.

> 비밀 값(Apple Music 키 등)은 Vercel 화면에만 넣고, 채팅이나 GitHub에는 올리지 마세요.

## 1. Vercel에 올리기

1. <https://vercel.com> 에서 **GitHub 계정으로 가입**해요.
2. **Add New… → Project** → `sonnely` 저장소 옆 **Import**.
   **Project Name**은 `sonnely`로 바꿔 주세요. 배포 주소가 이 이름으로 정해져요.
3. Framework Preset은 **Next.js**로 자동 선택돼요. 그대로 두세요.
4. **Environment Variables**를 펼쳐서 `.env.local`에 있는 값을 하나씩 넣어요.

   | 이름 | 값 |
   |---|---|
   | `APPLE_TEAM_ID` | `.env.local`과 같음 |
   | `APPLE_KEY_ID` | `.env.local`과 같음 |
   | `APPLE_PRIVATE_KEY` | `.env.local`과 같음 (.p8 내용 전체, 여러 줄 그대로) |

   `NEXT_PUBLIC_SITE_URL`은 **넣지 마세요.** 도메인이 없을 때는 Vercel 주소를 자동으로 써요.

5. **Deploy**를 누르고 1~2분 기다리면 `https://sonnely.vercel.app` 같은 주소 (이름이 이미 쓰이고 있으면 `sonnely-xxxx.vercel.app`)가 나와요.
   이 주소를 아래 단계에서 **배포 주소**라고 부를게요.

## 2. 확인하기

배포 주소에서 차례로 해보세요.

- [ ] 홈에 Apple Music 차트가 보여요 (안 보이면 환경변수 확인)
- [ ] 곡을 누르면 재생돼요
- [ ] 오른쪽 위 **Apple Music 연결** 후 보관함이 보여요

## 3. 도메인 연결 (나중에)

1. 도메인을 사요. Cloudflare Registrar는 원가로 팔아요.
   (`.kr` 도메인은 Cloudflare에서 안 팔아요. 가비아 같은 국내 업체에서 사요.)
2. Vercel 프로젝트 → **Settings → Domains → Add** → 산 도메인 입력 → 안내하는 DNS 값을 등록해요.
3. Vercel 환경변수에 `NEXT_PUBLIC_SITE_URL=https://내도메인` 을 추가하고 **Redeploy**.

## 4. 약관 채우기

`src/lib/legal.ts`의 **[대괄호] 값**을 모두 채워요. 남아 있으면 약관 페이지 위에 "초안" 표시가 떠요.

모두 채워 뒀어요 (2026-12-09): 운영자 "Sonnely 운영자", 문의 `help@sonnely.app`, 시행일 2026년 12월 9일.
`help@sonnely.app`은 Cloudflare **이메일 라우팅**으로 운영자 메일함에 전달돼요. 공개 날짜가 바뀌면 시행일도 바꿔 주세요.

## 알아둘 것

- **비밀 키 백업:** GitHub Secrets의 `TAURI_SIGNING_PRIVATE_KEY`와 로컬 `~/.tauri/sonnely-updater.key`는 같은 키예요. 잃어버리면 이미 설치한 앱이 업데이트를 못 받아요. 오프라인에도 한 부 보관하세요 (`RELEASES_TOKEN`도 Actions에만).
- **보안 헤더:** `next.config.ts`에 HSTS·Permissions-Policy 등이 있어요. MusicKit 때문에 전체 CSP는 아직 안 넣었어요.
- **Vercel Hobby(무료)는 비상업용**이에요. 광고나 결제 등으로 돈을 벌기 시작하면 Pro(월 $20)로 바꿔야 해요.
- `main`에 머지할 때마다 Vercel이 자동으로 다시 배포해요. PR을 열면 미리보기 주소도 따로 만들어줘요.
- Apple Music 개발자 토큰은 30일마다 서버가 알아서 새로 만들어요. Apple Developer Program 회원 자격(1년)이 끝나면 키도 멈춰요.

## 4. 주소 두 개 (sonnely.app · app.sonnely.app)

2026-12-09부터 `sonnely.app`은 소개·다운로드 페이지, `app.sonnely.app`은 플레이어예요 (컴퓨터 앱 안에서만 열려요). 같은 Vercel 프로젝트에 두 주소를 다 붙여요.

1. Vercel 프로젝트 → **Settings → Domains → Add** → `app.sonnely.app`. Vercel이 알려 주는 CNAME 값을 받아요.
2. Cloudflare → `sonnely.app` → **DNS → Add record**: 종류 `CNAME`, 이름 `app`, 값은 1의 CNAME, 프록시는 **DNS only(회색 구름)**.
3. Vercel Domains 화면에 `app.sonnely.app`이 "Valid Configuration"이 되면 끝이에요.
4. **이 주소가 열리는 걸 확인한 뒤에** 주소 나누기 PR을 머지해요. (2026-12-10에 연결해 뒀어요.)

나누는 코드는 `src/proxy.ts`예요. 브라우저로 `app.sonnely.app`에 오면 `sonnely.app`으로 보내고, 컴퓨터 앱은 처음 열 때 `?from=desktop`으로 쿠키를 받아요.
