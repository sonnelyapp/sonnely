# Supabase · 카카오 · 구글 로그인 연결하기

계정 만들기와 키 입력은 직접 해야 하는 부분이에요. 순서대로 따라 하면 돼요.

## 1. Supabase 프로젝트 만들기

1. [supabase.com](https://supabase.com)에 가입하고 **New project**를 눌러요.
2. 이름은 `loop`, Region은 **Northeast Asia (Seoul)**을 골라요.
3. Database Password는 비밀번호 관리자 등에 안전하게 보관해요. (코드에는 필요 없어요)

## 2. DB 테이블 만들기

1. 왼쪽 메뉴 **SQL Editor** → **New query**
2. [`supabase/migrations/20261206000000_init.sql`](../supabase/migrations/20261206000000_init.sql) 내용을 전부 붙여넣고 **Run**
3. 왼쪽 **Table Editor**에 `profiles`, `tracks` 등이 보이면 성공이에요.

## 3. `.env.local` 만들기

1. 프로젝트 폴더의 `.env.example`을 복사해서 이름을 `.env.local`로 바꿔요.
2. Supabase **Project Settings → API Keys**에서 값을 찾아 채워요.
   - `NEXT_PUBLIC_SUPABASE_URL`: Project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Publishable key (`sb_publishable_...`)
3. **Secret key(`sb_secret_...`)는 절대 넣지 마세요.** 브라우저에 노출되면 DB 전체 권한이 새어 나가요.
4. 개발 서버를 껐다 켜면 로그인 버튼이 활성화돼요.

## 4. 로그인 후 돌아올 주소 등록

Supabase **Authentication → URL Configuration**

- Site URL: `http://localhost:3000`
- Redirect URLs에 추가: `http://localhost:3000/auth/callback`
- 나중에 배포하면 실제 도메인 주소도 같은 방식으로 추가해요.

## 4-1. 이메일 회원가입

Supabase는 이메일 로그인이 기본으로 켜져 있어서 따로 설정할 건 없어요.

- **Authentication → Sign In / Providers → Email**에서 **Confirm email**이 켜져 있으면, 가입 후 인증 메일의 링크를 눌러야 로그인할 수 있어요.
- **Supabase 기본 메일 발송은 테스트용이에요.** 보낼 수 있는 양이 아주 적고, Supabase 조직 멤버의 이메일로만 보내질 수 있어요.
  실제로 다른 사람이 가입하게 하려면 **Authentication → Emails → SMTP Settings**에서 메일 발송 서비스(예: Resend)를 연결해야 해요.
- 인증 메일 링크는 **가입한 브라우저에서 열어야** 해요. 다른 기기에서 열면 로그인이 마무리되지 않아요.

## 5. 카카오 로그인 (보류 중)

> 지금은 구글 + 이메일만 써요. 카카오를 켤 때는 아래 설정 후
> `src/app/login/page.tsx`의 `KAKAO_LOGIN_ENABLED`를 `true`로, `src/app/login/actions.ts`의 `PROVIDERS`에 `"kakao"`를 추가해요.

1. [developers.kakao.com](https://developers.kakao.com) → **내 애플리케이션 → 애플리케이션 추가하기** (앱 이름: loop)
2. **앱 키**에서 **REST API 키**를 복사해요. → Supabase의 Client ID
3. **카카오 로그인 → 활성화 설정**을 ON
4. **카카오 로그인 → Redirect URI**에 추가:
   `https://<프로젝트ID>.supabase.co/auth/v1/callback`
5. **카카오 로그인 → 보안 → Client Secret** 코드 생성 후 활성화. → Supabase의 Client Secret
6. **동의항목**에서 닉네임, 프로필 사진을 설정해요.
   - 이메일 동의항목은 비즈 앱 전환이 필요할 수 있어요. 이메일 없이 쓰려면 Supabase 카카오 설정에 **Allow users without an email** 옵션이 있으면 켜주세요.
7. Supabase **Authentication → Sign In / Providers → Kakao**를 켜고 REST API 키와 Client Secret을 넣어요.

## 6. 구글 로그인

1. [console.cloud.google.com](https://console.cloud.google.com)에서 새 프로젝트 만들기
2. **API 및 서비스 → OAuth 동의 화면** 설정 (외부, 앱 이름 loop)
3. **사용자 인증 정보 → 사용자 인증 정보 만들기 → OAuth 클라이언트 ID** (웹 애플리케이션)
4. 승인된 리디렉션 URI에 추가:
   `https://<프로젝트ID>.supabase.co/auth/v1/callback`
5. 생성된 클라이언트 ID와 보안 비밀번호를 Supabase **Authentication → Sign In / Providers → Google**에 넣어요.

## 확인

`http://localhost:3000/login`에서 카카오나 구글로 로그인했을 때 헤더 오른쪽에 내 이름이 보이면 끝이에요.
Supabase **Table Editor → profiles**에도 내 프로필이 자동으로 생겨 있어야 해요.
