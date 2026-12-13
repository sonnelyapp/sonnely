/**
 * 지금 곡의 재생 위치를 소수점까지 (가사 단어 채움·줄 넘김용).
 *
 * MusicKit 의 currentPlaybackTime 은 반올림한 정수 초예요. 소리를 내는 <audio> 의 currentTime 은
 * 소수점까지 나오지만, 곡이 이어지면 앞 곡 길이만큼 앞서 있어요 (한 요소에 곡을 이어 붙여 틀어서).
 * 예전에는 둘이 2초 넘게 다르면 정수 초를 썼어서, 두 번째 곡부터 가사가 1초씩 뚝뚝 넘어갔어요.
 *
 * 그래서 곡마다 "오디오 시각 - 곡 시각" 차이(offset)를 재요.
 * 정수 초가 반올림이라 매 순간 offset 은 [오디오 - 정수 - 0.5, 오디오 - 정수 + 0.5] 안에 있고,
 * 이 범위를 계속 겹쳐 좁히면 정수 초가 한 번 넘어갈 때 한 프레임 오차 안으로 맞춰져요.
 */

export type PlaybackSample = {
  /** 지금 곡을 구별하는 값 (MusicKit nowPlayingItem.id). 바뀌면 처음부터 다시 재요 */
  key: string | null
  /** <audio> currentTime. 요소가 없으면 null */
  mediaTime: number | null
  /** MusicKit currentPlaybackTime (반올림한 정수 초) */
  roughTime: number
}

/** 반올림 오차. 범위가 이보다 넓게 벌어질 일은 없어서, 겹침이 비면 시크·끊김으로 보고 다시 재요 */
const HALF = 0.5

export function createPlaybackClock() {
  let key: string | null = null
  let lo = -Infinity
  let hi = Infinity

  return function read({ key: nextKey, mediaTime, roughTime }: PlaybackSample): number {
    if (mediaTime === null || !Number.isFinite(mediaTime) || !Number.isFinite(roughTime)) return roughTime
    if (nextKey !== key) {
      key = nextKey
      lo = -Infinity
      hi = Infinity
    }
    const raw = mediaTime - roughTime
    let nextLo = Math.max(lo, raw - HALF)
    let nextHi = Math.min(hi, raw + HALF)
    if (nextLo > nextHi) {
      nextLo = raw - HALF
      nextHi = raw + HALF
    }
    lo = nextLo
    hi = nextHi
    return Math.max(0, mediaTime - (lo + hi) / 2)
  }
}
