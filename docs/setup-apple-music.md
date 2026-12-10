# Apple Music 키 만들기

Sonnely는 Apple의 MusicKit으로 Apple Music을 불러오고 재생해요.
그러려면 Apple Developer Program 회원이 만든 **MusicKit 키**가 필요해요.

공식 API와 amp 프록시의 차이는 [`docs/apple-api.md`](apple-api.md)를 보세요.

> 키 파일(.p8)과 ID 값은 `.env.local`(과 Vercel 환경변수)에만 넣고, 채팅이나 GitHub에는 올리지 마세요.

## 1. Apple Developer Program 가입

1. <https://developer.apple.com/programs/enroll/> 에서 Apple ID로 가입해요. (1년 99달러)
2. 결제 후 승인 메일이 올 때까지 기다려요. 며칠 걸릴 수 있어요.

## 2. Media ID 만들기

1. <https://developer.apple.com/account/resources/identifiers/list> 로 가요.
2. 오른쪽 위 필터에서 **Media IDs**를 고르고 **+** 를 눌러요.
3. **Media IDs** → Continue
4. Description: `Sonnely`, Identifier: `media.com.sonnely.web` 처럼 적어요.
5. **MusicKit**에 체크 → Continue → Register

## 3. MusicKit 키 만들기

1. <https://developer.apple.com/account/resources/authkeys/list> 에서 **+** 를 눌러요.
2. Key Name: `Sonnely MusicKit`
3. **Media Services (MusicKit, ShazamKit, Apple Music Feed)** 에 체크 → 오른쪽 **Configure** →
   2단계에서 만든 Media ID를 골라요 → Save
4. Continue → Register
5. **Download**를 눌러 `AuthKey_XXXXXXXXXX.p8` 파일을 받아요.
   **딱 한 번만 받을 수 있어요.** 안전한 곳에 보관하세요.
6. 화면에 나오는 **Key ID**(10자리)를 적어 둬요.

## 4. 팀 ID 확인

<https://developer.apple.com/account> → **Membership details** 의 **Team ID**(10자리)

## 5. `.env.local`에 넣기

```
APPLE_TEAM_ID=팀ID
APPLE_KEY_ID=키ID
APPLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----
(.p8 파일을 메모장으로 열어 나오는 내용 전체)
-----END PRIVATE KEY-----"
```

넣은 뒤 개발 서버를 껐다 켜면, 홈에 Apple Music 차트가 나오고 곡을 누르면 재생돼요.
오른쪽 위 **Apple Music 연결**로 Apple ID를 연결하면 전곡 재생과 내 보관함을 쓸 수 있어요.
