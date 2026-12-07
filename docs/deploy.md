# 배포 가이드 (Vercel)

Loop를 인터넷에 공개하는 순서예요. 처음에는 Vercel이 무료로 주는 주소(`xxx.vercel.app`)로 열고,
도메인은 나중에 연결해도 돼요.

> 비밀 값(R2 비밀 키 등)은 Vercel 화면에만 넣고, 채팅이나 GitHub에는 올리지 마세요.

## 1. Vercel에 올리기

1. <https://vercel.com> 에서 **GitHub 계정으로 가입**해요.
2. **Add New… → Project** → `loop-web` 저장소 옆 **Import**.
3. Framework Preset은 **Next.js**로 자동 선택돼요. 그대로 두세요.
4. **Environment Variables**를 펼쳐서 `.env.local`에 있는 값을 하나씩 넣어요.

   | 이름 | 값 |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | `.env.local`과 같음 |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `.env.local`과 같음 |
   | `R2_ACCOUNT_ID` | `.env.local`과 같음 |
   | `R2_ACCESS_KEY_ID` | `.env.local`과 같음 |
   | `R2_SECRET_ACCESS_KEY` | `.env.local`과 같음 |
   | `R2_BUCKET` | `loop-media` |
   | `NEXT_PUBLIC_R2_PUBLIC_URL` | `.env.local`과 같음 |

   `NEXT_PUBLIC_SITE_URL`은 **넣지 마세요.** 도메인이 없을 때는 Vercel 주소를 자동으로 써요.
   (`.env.local`의 `localhost` 값을 넣으면 로그인 후 내 컴퓨터로 돌아가 버려요.)

5. **Deploy**를 누르고 1~2분 기다리면 `https://loop-web-xxxx.vercel.app` 같은 주소가 나와요.
   이 주소를 아래 단계에서 **배포 주소**라고 부를게요.

### 서버 지역 맞추기 (속도)

Vercel 서버와 Supabase DB가 멀면 페이지마다 느려져요.

1. Supabase 대시보드 → **Project Settings → General**에서 Region을 확인해요.
   (예: Northeast Asia (Seoul) = `ap-northeast-2`)
2. Vercel 프로젝트 → **Settings → Functions → Function Region**에서 같은 지역을 골라요.
   서울이면 **Seoul, South Korea (icn1)**.
3. **Deployments**에서 마지막 배포의 `⋯` → **Redeploy**.

## 2. Supabase에 배포 주소 알려주기

로그인 후 돌아갈 주소를 허락해 줘야 해요.

1. Supabase 대시보드 → **Authentication → URL Configuration**
2. **Site URL**: 배포 주소 (예: `https://loop-web-xxxx.vercel.app`)
3. **Redirect URLs**에 **Add URL**로 추가:
   - `https://loop-web-xxxx.vercel.app/**`
   - `http://localhost:3000/**` (개발용, 이미 있으면 그대로)

## 3. R2에 배포 주소 허락하기 (업로드용)

브라우저에서 R2로 바로 올리기 때문에, 배포 주소도 허락해야 해요.

1. Cloudflare → **R2 → loop-media → Settings → CORS Policy → Edit**
2. `AllowedOrigins`에 배포 주소를 추가해요.

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000", "https://loop-web-xxxx.vercel.app"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["content-type"],
    "MaxAgeSeconds": 3600
  }
]
```

## 4. 확인하기

배포 주소에서 차례로 해보세요.

- [ ] 홈 차트가 보여요
- [ ] 구글 로그인 후 다시 배포 주소로 돌아와요 (localhost로 가면 2단계 확인)
- [ ] 곡 올리기가 끝까지 돼요 (업로드 중 멈추면 3단계 확인)
- [ ] 곡 재생, 좋아요, 댓글이 돼요

## 5. 도메인 연결 (나중에)

1. 도메인을 사요. Cloudflare Registrar는 원가로 팔고, 이미 R2를 쓰고 있어서 관리가 편해요.
   (`.kr` 도메인은 Cloudflare에서 안 팔아요. 가비아 같은 국내 업체에서 사요.)
2. Vercel 프로젝트 → **Settings → Domains → Add** → 산 도메인 입력 → 안내하는 DNS 값을 등록해요.
3. Vercel 환경변수에 `NEXT_PUBLIC_SITE_URL=https://내도메인` 을 추가하고 **Redeploy**.
4. 2단계(Supabase)와 3단계(R2 CORS)에 새 도메인 주소도 추가해요.

## 6. 메일 발송 (도메인 연결 후, 이메일 가입을 열기 전에)

Supabase 기본 메일은 테스트용이라 **팀원 이메일로만** 가고, 시간당 몇 통으로 제한돼요.
일반 사용자가 이메일로 가입하려면 메일 발송 서비스를 연결해야 하고, 이건 **내 도메인이 있어야** 해요.

1. <https://resend.com> 가입 → **Domains → Add Domain** → 안내하는 DNS 값 등록 → Verified 확인
2. **API Keys → Create** (Sending access)
3. Supabase → **Authentication → Emails → SMTP Settings → Enable custom SMTP**
   - Host `smtp.resend.com`, Port `465`, Username `resend`, Password = 방금 만든 API 키
   - Sender email: `no-reply@내도메인`, Sender name: `Loop`

그 전까지는 구글 로그인만 써도 서비스는 잘 돌아가요.

## 7. 약관 채우기 (정식 공개 전에)

`src/lib/legal.ts`의 **[대괄호] 값**을 모두 채워요. 남아 있으면 약관 페이지 위에 "초안" 표시가 떠요.

운영자("Loop 운영자"), 개인정보 보호책임자, Supabase 지역(서울)은 채워 뒀어요. 배포하는 날 남은 두 개만 채우면 돼요.

- 문의 이메일 (도메인을 산 뒤 전용 주소, 예: `help@getloopmusic.com`)
- 시행일 (정식 공개하는 날)
- 실제로 쓰지 않는 업체가 있으면 `PROCESSORS`에서 빼요 (예: 아직 Resend를 안 붙였으면 Resend)

## 알아둘 것

- **Vercel Hobby(무료)는 비상업용**이에요. 광고나 결제 등으로 돈을 벌기 시작하면 Pro(월 $20)로 바꿔야 해요.
- **Supabase 무료 플랜은 1주일 동안 아무도 안 쓰면 일시 정지**돼요. 대시보드에서 다시 켤 수 있어요.
- `main`에 머지할 때마다 Vercel이 자동으로 다시 배포해요. PR을 열면 미리보기 주소도 따로 만들어줘요.
  (미리보기 주소에서는 로그인하면 배포 주소로 돌아가요. 테스트는 배포 주소에서 해주세요.)
