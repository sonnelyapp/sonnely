import type { DesktopOs } from "@/lib/downloads"

/**
 * 소개·다운로드 페이지(sonnely.app) 문구. 기본은 영어(/), 오른쪽 위 버튼으로 한국어(/ko)로 바꿔요.
 * 두 말의 모양(키)이 같아야 해서 영어를 기준으로 타입을 잡아요.
 */
export type Lang = "en" | "ko"

const en = {
  meta: {
    /** 탭 제목은 이름만 (사용자 요청) */
    title: "Sonnely",
    description: "An Apple Music player where lyrics flow and album art fills the screen. For Windows, Mac and Linux.",
  },
  header: {
    home: "Sonnely home",
    download: "Download",
    /** 다른 말로 바꾸는 버튼 (그 말로 써요) */
    switchLabel: "한국어",
    switchAria: "한국어로 보기",
    source: "Source code on GitHub",
  },
  hero: {
    title: ["Enjoy Apple Music", "even more"],
    sub: "A player where lyrics flow and album art fills the screen. In a lightweight desktop app.",
  },
  featuresTitle: "Make every listen bigger",
  features: {
    lyrics: { title: "Flowing lyrics", text: "Real-time lyrics that fill in word by word" },
    immersive: { title: "Immersive mode", text: "Fill your screen with album art and lyrics" },
    shelf: { title: "Shelf", text: "Flip through album covers to pick the next song" },
    library: { title: "Your library, as is", text: "Brings in your Apple Music library and playlists" },
    radio: { title: "New music and radio", text: "New releases, charts and radio in one place" },
    desktop: { title: "Made for desktop", text: "Shortcuts, a sleep timer and your song on Discord" },
  },
  download: {
    title: "Get Sonnely",
    sub: "The installer is only a few MB. Download it, open it and connect Apple Music. That's it.",
    /** 버튼: "Download for Windows" */
    getFor: (os: string) => `Download for ${os}`,
    /** 다른 컴퓨터용 작은 버튼 */
    otherFor: (os: string) => `For ${os}`,
    mobileNote: "Desktop apps (Windows, Mac and Linux) only for now · The phone app is coming soon",
    /** Linux 첫 화면 버튼 아래: 크롬이 있어야 해요 (Linux 앱은 크롬 앱 창이에요) */
    linuxNote: "Free · Ubuntu and Debian (.deb) · Requires Google Chrome and Apple Music",
    /** 첫 화면 버튼 아래. version 은 지금 받는 앱 버전 (못 읽으면 null) */
    note: (size: string | null, version: string | null) =>
      `Free · ${version ? `v${version} · ` : ""}${size ? `${size} · ` : ""}Requires Apple Music`,
    /** 다운로드 칸 위 작은 글씨: 지금 받는 앱 버전 */
    version: (version: string) => `Latest version ${version}`,
    os: {
      windows: {
        detail: "Windows 10 and 11",
        firstRun: "If a blue warning appears the first time you run it, click \"More info\" → \"Run anyway\".",
      },
      mac: {
        detail: "Apple Silicon and Intel",
        firstRun:
          "Drag Sonnely to the Applications folder and open it from there. If macOS says it can't verify the app, go to System Settings → Privacy & Security and click \"Open Anyway\".",
      },
      linux: {
        detail: "Ubuntu, Debian and more (.deb)",
        firstRun:
          "Needs Google Chrome (or another Chromium browser) for Apple Music playback. Install with: sudo apt install ./Sonnely-Linux.deb",
      },
    } satisfies Record<DesktopOs, { detail: string; firstRun: string }>,
    phone: {
      title: "Phone",
      sub: "iPhone · Android",
      badge: "Coming soon",
      text: "We're building the phone app. For now, please listen with the desktop app.",
    },
  },
  faqTitle: "FAQ",
  faq: [
    {
      q: "Do I need an Apple Music subscription?",
      a: "Yes. Sonnely is a player for Apple Music, so you need an Apple Music subscription to hear full songs. Without connecting, you only get 30-second previews.",
    },
    { q: "Do I have to pay?", a: "No, Sonnely is free." },
    {
      q: "Does Sonnely keep my Apple ID?",
      a: "No. You sign in through Apple's own window, and the connection stays only on your computer.",
    },
    {
      q: "Can I listen on my phone or in a browser?",
      a: "For now, only with the Windows, Mac and Linux apps. The phone app is coming soon.",
    },
    {
      q: "I see a warning when I install it",
      a: "The app isn't signed with a company certificate yet. On Windows, click \"More info\" → \"Run anyway\". On Mac, go to System Settings → Privacy & Security and click \"Open Anyway\".",
    },
    {
      q: "How do I update Sonnely?",
      a: "The Windows and Mac apps download new versions on their own. Quit Sonnely completely and open it again to finish. To update right away, use \"Check for Updates\" at the bottom of Settings. If it doesn't work, download the app here and install it again. On Mac, Sonnely has to be in the Applications folder to update.",
    },
    {
      q: "Can I show what I'm listening to on Discord?",
      a: "Yes, with the Windows and Mac apps. Turn it on in Settings, and the song, artist and cover appear on your Discord profile while you listen. The Discord desktop app has to be open. It doesn't work with Discord in a browser.",
    },
  ],
  footer: {
    terms: "Terms",
    privacy: "Privacy",
    contact: "Contact",
    source: "GitHub",
    notice: "Not affiliated with Apple. Apple Music is a trademark of Apple Inc.",
  },
}

export type LandingCopy = typeof en

const ko: LandingCopy = {
  meta: {
    title: "Sonnely",
    description: "가사가 흐르고 앨범 커버가 화면을 채우는 Apple Music 플레이어. Windows·Mac·Linux 앱으로 들어요.",
  },
  header: {
    home: "Sonnely 소개",
    download: "다운로드",
    switchLabel: "English",
    switchAria: "View in English",
    source: "GitHub에서 코드 보기",
  },
  hero: {
    title: ["Apple Music을", "더 즐겁게"],
    sub: "가사가 흐르고 앨범 커버가 화면을 채우는 플레이어. 가벼운 컴퓨터 앱으로 들어요.",
  },
  featuresTitle: "듣는 순간을 더 크게",
  features: {
    lyrics: { title: "흐르는 가사", text: "부르는 단어까지 따라 채워지는 실시간 가사" },
    immersive: { title: "몰입 모드", text: "커버와 가사로 화면을 가득 채워서 들어요" },
    shelf: { title: "진열대", text: "앨범 커버를 넘기면서 다음 곡을 골라요" },
    library: { title: "내 보관함 그대로", text: "Apple Music 보관함·플레이리스트를 그대로 불러와요" },
    radio: { title: "신곡과 라디오", text: "새로 나온 곡, 차트, 라디오 방송을 한곳에서" },
    desktop: { title: "컴퓨터에 맞게", text: "단축키, 취침 타이머, 디스코드 프로필에 듣는 곡 표시" },
  },
  download: {
    title: "Sonnely 받기",
    sub: "설치 파일이 몇 MB밖에 안 돼요. 받아서 열고 Apple Music을 연결하면 끝이에요.",
    getFor: (os) => `${os}용 받기`,
    otherFor: (os) => `${os}용`,
    mobileNote: "지금은 컴퓨터(Windows·Mac·Linux) 앱만 있어요 · 휴대폰 앱은 준비 중이에요",
    linuxNote: "무료 · Ubuntu·Debian(.deb) · Google Chrome과 Apple Music 구독이 필요해요",
    note: (size, version) => `무료 · ${version ? `v${version} · ` : ""}${size ? `${size} · ` : ""}Apple Music 구독이 필요해요`,
    version: (version) => `최신 버전 ${version}`,
    os: {
      windows: {
        detail: "Windows 10·11",
        firstRun: "처음 실행할 때 파란 경고 창이 뜨면 \"추가 정보\" → \"실행\"을 눌러 주세요.",
      },
      mac: {
        detail: "Apple Silicon·Intel 모두",
        firstRun:
          "Sonnely를 응용 프로그램 폴더로 옮긴 뒤 거기서 열어 주세요. \"확인할 수 없다\"는 창이 뜨면 시스템 설정 → 개인정보 보호 및 보안 → \"그래도 열기\"를 눌러 주세요.",
      },
      linux: {
        detail: "Ubuntu·Debian 등 (.deb)",
        firstRun:
          "Apple Music 재생에 Google Chrome(또는 크롬 계열 브라우저)이 필요해요. 설치: sudo apt install ./Sonnely-Linux.deb",
      },
    },

    phone: {
      title: "휴대폰",
      sub: "iPhone · Android",
      badge: "준비 중이에요",
      text: "휴대폰 앱은 만들고 있어요. 지금은 컴퓨터 앱으로 들어 주세요.",
    },
  },
  faqTitle: "자주 묻는 것",
  faq: [
    {
      q: "Apple Music 구독이 필요한가요?",
      a: "네. Sonnely는 Apple Music을 더 즐겁게 듣는 플레이어라서, 곡 전체를 들으려면 Apple Music 구독이 필요해요. 연결하지 않으면 30초 미리 듣기만 돼요.",
    },
    { q: "돈을 내야 하나요?", a: "아니요, Sonnely는 무료예요." },
    {
      q: "내 Apple ID 정보를 Sonnely가 보관하나요?",
      a: "아니요. 로그인은 Apple 창에서 하고, 연결 정보는 내 컴퓨터에만 남아요.",
    },
    {
      q: "휴대폰이나 브라우저에서도 들을 수 있나요?",
      a: "지금은 Windows·Mac·Linux 컴퓨터 앱으로만 들을 수 있어요. 휴대폰 앱은 준비 중이에요.",
    },
    {
      q: "설치할 때 경고 창이 떠요",
      a: "아직 회사 인증서로 서명하지 않아서 그래요. Windows는 \"추가 정보 → 실행\", Mac은 \"시스템 설정 → 개인정보 보호 및 보안 → 그래도 열기\"를 누르면 돼요.",
    },
    {
      q: "업데이트는 어떻게 하나요?",
      a: "Windows와 Mac 앱은 새 버전을 알아서 받아요. 완전히 껐다가 다시 켜면 새 버전이 돼요. 바로 하려면 설정 맨 아래에서 \"업데이트 확인\"을 눌러 주세요. 잘 안 되면 여기서 새로 받아 설치하면 돼요. Mac은 앱이 응용 프로그램 폴더에 있어야 업데이트돼요.",
    },
    {
      q: "듣는 곡을 디스코드에 보여 줄 수 있나요?",
      a: "네, Windows와 Mac 앱에서 돼요. 설정에서 켜면 듣는 동안 곡, 가수, 커버가 디스코드 프로필에 떠요. 디스코드 컴퓨터 앱이 켜져 있어야 해요. 브라우저 디스코드로는 안 떠요.",
    },
  ],
  footer: {
    terms: "이용약관",
    privacy: "개인정보처리방침",
    contact: "문의",
    source: "GitHub",
    notice: "Apple과 제휴하지 않은 서비스예요. Apple Music은 Apple Inc.의 상표예요.",
  },
}

export const LANDING_COPY: Record<Lang, LandingCopy> = { en, ko }
