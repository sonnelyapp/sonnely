# Cloudflare R2 (음원 저장소) 연결하기

음원과 커버 이미지는 Cloudflare R2에 저장해요. R2는 **파일을 내려받는(재생하는) 전송 비용이 0원**이라 음악 서비스에 맞아요.
무료 구간: 저장 10GB, 업로드 요청 월 100만 회, 읽기 요청 월 1,000만 회.

## 1. R2 켜기

1. [dash.cloudflare.com](https://dash.cloudflare.com)에 가입하고 로그인해요.
2. 왼쪽 메뉴 **R2 Object Storage**를 눌러요.
3. 처음 쓸 때 결제 수단 등록을 요구할 수 있어요. 무료 구간 안에서는 요금이 나가지 않아요.

## 2. 버킷 만들기

1. **Create bucket**
2. 이름: `loop-media`
3. Location: **Automatic** (또는 Asia-Pacific 힌트)
4. **Create bucket**

## 3. 공개 주소 켜기 (재생용)

1. 만든 버킷 → **Settings** → **Public Development URL**(r2.dev)에서 **Enable**
2. 나오는 주소(`https://pub-xxxxxxxx.r2.dev`)를 복사해 둬요. → `NEXT_PUBLIC_R2_PUBLIC_URL`

> r2.dev 주소는 개발용이에요. 런칭할 때는 내 도메인(예: `media.loop.kr`)을 연결해서 바꿔요.

## 4. CORS 설정 (브라우저에서 바로 업로드하려면 필요)

버킷 → **Settings** → **CORS Policy** → **Add CORS policy**(또는 Edit)에 아래를 붙여넣고 저장해요.

```json
[
  {
    "AllowedOrigins": ["http://localhost:3000"],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["content-type"],
    "MaxAgeSeconds": 3600
  }
]
```

배포하면 `AllowedOrigins`에 실제 사이트 주소도 추가해요.

## 5. API 토큰 만들기 (서버가 업로드 허가를 내주는 데 필요)

1. R2 첫 화면 오른쪽 **Account Details**의 **API Tokens → Manage**(또는 **Manage R2 API Tokens**)
2. **Create Account API token**(또는 Create User API Token)
3. Permissions: **Object Read & Write**
4. Specify bucket(s): **Apply to specific buckets only** → `loop-media`
5. **Create** 하면 아래 값이 나와요. **이 화면을 벗어나면 Secret은 다시 볼 수 없어요.**
   - Access Key ID → `R2_ACCESS_KEY_ID`
   - Secret Access Key → `R2_SECRET_ACCESS_KEY`
   - 같은 화면 또는 R2 첫 화면의 **Account ID** → `R2_ACCOUNT_ID`

## 6. `.env.local`에 넣기

```
R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET=loop-media
NEXT_PUBLIC_R2_PUBLIC_URL=https://pub-xxxxxxxx.r2.dev
```

- `R2_` 로 시작하는 값은 **서버에서만** 쓰여서 브라우저에 노출되지 않아요. (`NEXT_PUBLIC_`이 붙은 것만 브라우저에 보여요)
- Secret Access Key는 채팅이나 GitHub에 절대 올리지 마세요. `.env.local`은 GitHub에 올라가지 않아요.
- 저장한 뒤 개발 서버를 껐다 켜요.
