/**
 * Apple 재생 서버와의 연결을 살려 둬요. 곡을 누르자마자 소리가 나게 하려고요.
 *
 * 2026-12-10 측정 (한국 가정 인터넷, Windows·WSL 둘 다):
 * - play.itunes.apple.com(재생 정보·라이선스)은 새 연결(TLS)을 맺는 데 2~5초가 걸리거나 아예 실패해요.
 *   다른 Apple 서버(api.music, itunes.apple.com)는 0.2~0.3초예요.
 * - 10초쯤 아무 요청이 없으면 연결이 말없이 끊겨서, 다음 곡을 누르면 끊긴 연결을 쓰다가 "Failed to fetch"가 나요.
 * - 5초마다 작은 요청을 보내 연결을 살려 두면 곡을 눌렀을 때 새 연결 없이 바로 요청해요
 *   (재생 정보 + 라이선스 5.7~6.7초 → 1.75초).
 *
 * 그래서 Apple Music에 연결돼 있고, 창이 보이거나 음악이 나오는 동안에만, 5초마다 작은 요청을 보내요.
 * 10분 넘게 아무것도 안 하고 음악도 안 나오면 멈춰요.
 * 음악 파일 서버(aod-ssl)도 살려 봤지만 차이가 없었고(첫 요청은 캐시에서 나와요), 403 오류만 콘솔에 쌓여서 뺐어요.
 */

import type { MusicKitInstance } from "./musickit-client"

/** 이보다 길게 조용하면 연결이 끊겨요 (6초는 살아 있고 10초는 끊겼어요) */
const PING_MS = 5_000
/** 이만큼 아무것도 안 하고 음악도 안 나오면 멈춰요 */
const IDLE_MS = 10 * 60_000

/**
 * MusicKit이 재생 정보·라이선스를 받는 서버. 쿠키 없이(credentials omit) 보내야 MusicKit과 같은 연결을 써요.
 * widevineCert 는 MusicKit도 받는 작은 공개 인증서(1.4KB)이고 CORS 가 열려 있어요
 */
const PLAY_URL = "https://play.itunes.apple.com/WebObjects/MZPlay.woa/wa/widevineCert"

function ping() {
  void fetch(PLAY_URL, { credentials: "omit", cache: "no-store" }).catch(() => {})
}

/** 연결 살려 두기를 시작해요. 돌려주는 함수를 부르면 멈춰요 */
export function keepPlaybackConnectionsWarm(music: MusicKitInstance): () => void {
  let lastActive = Date.now()
  const markActive = () => {
    lastActive = Date.now()
  }
  const tick = () => {
    if (!music.isAuthorized) return
    if (!music.isPlaying) {
      if (document.visibilityState !== "visible") return
      if (Date.now() - lastActive > IDLE_MS) return
    }
    ping()
  }

  const activity = ["pointerdown", "pointermove", "keydown", "wheel"] as const
  for (const name of activity) window.addEventListener(name, markActive, { passive: true })
  // 창으로 돌아오면 바로 한 번 (그동안 끊겼을 수 있어요)
  const onVisible = () => {
    if (document.visibilityState === "visible") {
      markActive()
      tick()
    }
  }
  document.addEventListener("visibilitychange", onVisible)
  const timer = window.setInterval(tick, PING_MS)
  tick()

  return () => {
    window.clearInterval(timer)
    document.removeEventListener("visibilitychange", onVisible)
    for (const name of activity) window.removeEventListener(name, markActive)
  }
}
