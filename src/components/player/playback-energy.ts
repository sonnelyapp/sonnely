/**
 * MusicKit 오디오(#apple-music-player)에서 재생 세기(0~1)를 읽어요.
 * 같은 요소에 MediaElementSource는 한 번만 붙일 수 있어서 프로세스에 하나만 두고 나눠 써요.
 * 교차 출처 스트림이면 분석이 막혀 0만 나와요 → 그때는 호출 쪽에서 시간 기반 요동을 쓰면 돼요.
 */

type Tap = {
  ctx: AudioContext
  analyser: AnalyserNode
  data: Uint8Array<ArrayBuffer>
}

let tap: Tap | null = null
let tapFailed = false

function ensureTap(): Tap | null {
  if (tapFailed) return null
  if (tap) return tap
  if (typeof window === "undefined") return null
  const audio = document.getElementById("apple-music-player")
  if (!(audio instanceof HTMLMediaElement)) return null
  try {
    const ctx = new AudioContext()
    const source = ctx.createMediaElementSource(audio)
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    analyser.smoothingTimeConstant = 0.82
    source.connect(analyser)
    // 소스를 붙이면 기본 출력이 끊겨서, 분석기를 지나 스피커로 다시 이어야 소리가 나요
    analyser.connect(ctx.destination)
    tap = { ctx, analyser, data: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)) }
    return tap
  } catch {
    tapFailed = true
    return null
  }
}

/** 저음·중음 위주로 0~1. 분석기를 못 쓰면 null */
export function readPlaybackEnergy(): number | null {
  const t = ensureTap()
  if (!t) return null
  if (t.ctx.state === "suspended") void t.ctx.resume()
  t.analyser.getByteFrequencyData(t.data)
  // 앞쪽 빈(저음~중저음)만 평균. 조용하면 0에 가까워요
  const bins = Math.min(24, t.data.length)
  let sum = 0
  for (let i = 0; i < bins; i++) sum += t.data[i]!
  const avg = sum / (bins * 255)
  // 완전 무음(교차 출처 등)과 구분: 아주 작아도 분석기가 살아 있으면 0에 가까운 값을 줘요
  return Math.min(1, avg * 1.65)
}

/**
 * 주파수 막대용 세기(0~1)를 out 길이만큼 채워요. 저음 쪽을 더 촘촘히 나눠요.
 * 분석기를 못 쓰거나 전부 0이면(교차 출처, 보호된 스트림) false → 호출 쪽에서 가짜 움직임을 써요
 */
export function readPlaybackSpectrum(out: Float32Array): boolean {
  const t = ensureTap()
  if (!t) return false
  if (t.ctx.state === "suspended") void t.ctx.resume()
  t.analyser.getByteFrequencyData(t.data)
  // 위쪽 빈은 거의 비어 있어서 앞쪽 70%만 써요
  const usable = Math.floor(t.data.length * 0.7)
  let any = 0
  for (let i = 0; i < out.length; i++) {
    const from = Math.floor(usable * (i / out.length) ** 1.6)
    const to = Math.max(from + 1, Math.floor(usable * ((i + 1) / out.length) ** 1.6))
    let peak = 0
    for (let j = from; j < to; j++) peak = Math.max(peak, t.data[j]!)
    out[i] = peak / 255
    any += peak
  }
  return any > 0
}
