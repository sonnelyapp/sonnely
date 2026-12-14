/**
 * 켜져 있는 MusicKit(v3)에 새 개발자 토큰을 넣어요. 새로고침도, 재생 멈춤도 없어요.
 *
 * MusicKit 에는 토큰을 바꾸는 공개 API 가 없어요 (`music.developerToken` 은 읽기 전용).
 * 그래서 MusicKit 이 토큰을 들고 있는 곳을 직접 바꾸고, MusicKit 이 사용자 토큰이 바뀔 때
 * 스스로 하는 것처럼 API 클라이언트를 다시 만들어요 (MediaAPIService.resetAPI).
 * - storekit.developerToken: /me/storefront·계정 확인·재생 키(라이선스) 요청이 읽어요
 * - storekit._developerToken: 같은 토큰의 해석본 (만료 시각·팀 ID)
 * - storekit._serviceSetupView.developerToken: Apple ID 로그인 창
 * - _services.itemLoader: 곡 정보 불러오기
 * - apiService.resetAPI(): music.api (api.music.apple.com 요청) 의 Authorization 헤더
 * - playActivity 의 _accessToken: 들은 기록을 Apple 에 보낼 때 (최근 재생)
 * MusicKit 이 바뀌어 이 구조가 없어지면 false 를 줘요. 그때는 연결을 끊지 않아요.
 */

import type { MusicKitInstance } from "./musickit-client"

type DeveloperTokenObject = { token: string }

type StoreKitInternals = {
  developerToken?: string
  _developerToken?: DeveloperTokenObject
  _serviceSetupView?: { developerToken?: string }
}

/** 들은 기록 보내기. 만들 때 받은 토큰을 문자열로 들고 있어요 (_paf, sender.sender 의 _accessToken) */
type PlayActivityTracker = { _activityTracker?: unknown }

type MusicKitInternals = {
  _services?: {
    playActivity?: { trackers?: PlayActivityTracker[] }
    apiManager?: {
      store?: { storekit?: StoreKitInternals }
      apiService?: { resetAPI?: () => unknown }
    }
    itemLoader?: { configure?: (options: { developerToken: string }) => void }
  }
}

/** 들은 기록 보내기 객체 안에서 옛 토큰 문자열을 새 토큰으로 바꿔요. _paf·sender 아래만 봐요 */
function replaceAccessToken(target: unknown, previous: string, token: string, depth = 3) {
  if (!target || typeof target !== "object" || depth < 0) return
  const record = target as Record<string, unknown>
  for (const key of Object.keys(record)) {
    const value = record[key]
    if (value === previous) record[key] = token
    else if (key === "_paf" || key === "sender") replaceAccessToken(value, previous, token, depth - 1)
  }
}

/** 새 토큰을 넣고, MusicKit 이 그 토큰을 쓰는지 확인해요. 넣지 못했으면 false */
export async function applyDeveloperToken(music: MusicKitInstance, token: string): Promise<boolean> {
  const services = (music as unknown as MusicKitInternals)._services
  const apiManager = services?.apiManager
  const storekit = apiManager?.store?.storekit
  const parsed = storekit?._developerToken
  const resetAPI = apiManager?.apiService?.resetAPI
  if (!storekit || !parsed || typeof resetAPI !== "function") return false
  const previous = music.developerToken
  if (previous === token) return true

  // MusicKit 의 DeveloperToken 클래스로 해석해요. 모양이 틀리거나 만료된 토큰이면 여기서 throw 해요
  const DeveloperToken = parsed.constructor as new (token: string) => DeveloperTokenObject
  let next: DeveloperTokenObject
  try {
    next = new DeveloperToken(token)
  } catch {
    return false
  }

  storekit._developerToken = next
  storekit.developerToken = token
  if (storekit._serviceSetupView) storekit._serviceSetupView.developerToken = token
  services?.itemLoader?.configure?.({ developerToken: token })
  for (const tracker of services?.playActivity?.trackers ?? []) {
    replaceAccessToken(tracker?._activityTracker, previous, token)
  }
  await resetAPI.call(apiManager.apiService)
  return music.developerToken === token
}
