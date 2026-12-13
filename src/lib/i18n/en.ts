/**
 * 플레이어 화면 영어 문구. 기준 사전이라 한국어(ko.ts)는 이 모양(키)을 그대로 따라야 해요.
 * Apple Music 앱처럼 짧게, 버튼·메뉴는 Title Case로 써요.
 * 값에 숫자·이름이 들어가면 함수로 둬요.
 */
export const en = {
  nav: {
    mainMenu: "Main",
    home: "Home",
    new: "New",
    radio: "Radio",
    charts: "Charts",
    search: "Search",
    library: "Library",
    /** 왼쪽 메뉴의 구역 제목 (한국어는 아래 탭 "보관함"과 달라요) */
    libraryHeading: "Library",
    recentlyAdded: "Recently Added",
    recentlyPlayed: "Recently Played",
    songs: "Songs",
    albums: "Albums",
    artists: "Artists",
    sonnelyHome: "Sonnely Home",
  },
  playlists: {
    heading: "Playlists",
    authExpired: "Apple Music was disconnected. Please connect again.",
    loadFailed: "Couldn't load playlists. Try Again",
    empty: "No playlists yet.",
  },
  account: {
    connect: "Connect Apple Music",
    preparing: "Getting Apple Music ready…",
    menu: "Account",
    connected: "Connected",
    connectedTitle: "Connected to Apple Music",
    connectedNote: "Your library and full songs are ready.",
    library: "Library",
    settings: "Settings",
    disconnect: "Disconnect",
  },
  player: {
    openNowPlaying: "Open Now Playing",
    expand: "Expand",
    previous: "Previous",
    next: "Next",
    play: "Play",
    pause: "Pause",
    loading: "Loading",
    mute: "Mute",
    unmute: "Unmute",
    position: "Playback Position",
    volume: "Volume",
    shuffleOn: "Turn On Shuffle",
    shuffleOff: "Turn Off Shuffle",
    repeat: { off: "Repeat Off", all: "Repeat All", one: "Repeat One" },
    /** 반복 버튼 설명 뒤에 붙어요: "Repeat Off (click to change)" */
    repeatHint: "click to change",
  },
  settings: {
    title: "Settings",
    theme: {
      label: "Appearance",
      system: "System",
      systemSheet: "Use System Setting",
      light: "Light",
      dark: "Dark",
    },
    language: { label: "Language" },
    autoplay: {
      heading: "Autoplay",
      label: "Play Similar Songs",
      onNote:
        "When your queue runs out, Sonnely keeps playing songs similar to the last one. Autoplay is off while Repeat is on.",
      offNote: "Turn on to keep playing similar songs when your queue runs out.",
    },
    sleepTimer: {
      heading: "Sleep Timer",
      label: "Stop at a Set Time",
      stopAt: "Stop At",
      onNote: (time: string) => `Playback stops every day at ${time}. Keep Sonnely open.`,
      offNote: "Turn on to stop playback at the same time every day. Great for falling asleep to a playlist.",
      stopped: (time: string) => `Sleep Timer stopped playback at ${time}.`,
    },
    closeToTray: {
      heading: "Desktop App",
      label: "Keep in Tray When Closed",
      onNote: "Music keeps playing after you close the window. To quit, choose Quit Sonnely from the tray menu.",
      offNote:
        "Turn on to keep Sonnely in the tray and the music playing after you close the window. Right now, closing the window quits Sonnely.",
    },
    appleMusic: {
      heading: "Apple Music",
      connect: "Connect Apple Music",
      disconnect: "Disconnect",
      unavailable: "Getting Apple Music ready.",
      error: "Couldn't load Apple Music. Try refreshing the page.",
      connectedNote: "If you disconnect, your library is removed from this device and songs play as 30-second previews.",
      signedOutNote: "Connect an Apple ID with an Apple Music subscription to play full songs and see your library.",
    },
    shortcuts: {
      heading: "Keyboard Shortcuts",
      playPause: "Play / Pause",
      seek: "Back / Forward 10 Seconds",
      track: "Previous / Next Song",
      volume: "Volume Up / Down",
      mute: "Mute",
      search: "Search",
    },
    appVersion: {
      /** "Sonnely for Windows" */
      app: (platform: string) => `Sonnely for ${platform}`,
      version: (version: string) => `Version ${version}`,
      oldVersion: "Version 0.4.0 or earlier",
      latest: "Up to date",
      available: (version: string) => `New version ${version}`,
      check: "Check for Updates",
      checking: "Checking…",
      update: "Update",
      installing: "Installing…",
      installingNote: "Downloading the new version. When it's done, Sonnely will close and reopen on its own.",
      checkFailed: "Couldn't check for updates. Check your internet connection.",
      installFailed: "Couldn't install the update. Try again in a moment.",
    },
  },
}

export type Dictionary = typeof en
