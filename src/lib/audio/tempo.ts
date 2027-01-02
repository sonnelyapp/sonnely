/**
 * 곡 빠르기(BPM) 추정. 재생 중인 소리는 Apple 보호 때문에 직접 못 읽을 때가 많아서,
 * 보호가 없는 30초 미리듣기 파일을 한 번 받아 박자 간격을 재요.
 */

/** 소리 크기가 갑자기 커지는 정도(박자가 치는 곳)를 1초에 fps번 잰 값 */
export function onsetEnvelope(samples: Float32Array, sampleRate: number, fps = 100): Float32Array {
  const hop = Math.max(1, Math.floor(sampleRate / fps))
  const frames = Math.floor(samples.length / hop)
  const env = new Float32Array(frames)
  let prev = 0
  for (let f = 0; f < frames; f++) {
    let sum = 0
    const from = f * hop
    for (let i = from; i < from + hop; i++) sum += samples[i]! * samples[i]!
    const level = Math.log1p(Math.sqrt(sum / hop) * 100)
    // 커질 때만 세요. 작아지는 건 박자가 아니에요
    env[f] = Math.max(0, level - prev)
    prev = level
  }
  return env
}

/**
 * 박자 세기 곡선에서 BPM을 찾아요. 일정 간격으로 되풀이되는 간격(자기상관)이 가장 강한 곳.
 * 반이나 두 배로 잘못 잡지 않게 사람들이 흔히 느끼는 빠르기(약 120) 근처에 가중치를 줘요.
 */
export function tempoFromEnvelope(env: Float32Array, fps = 100, min = 70, max = 180): number | null {
  if (env.length < fps * 4) return null
  let mean = 0
  for (const v of env) mean += v
  mean /= env.length
  const x = env.map((v) => v - mean)
  let best = 0
  let bestLag = 0
  const minLag = Math.floor((60 * fps) / max)
  const maxLag = Math.ceil((60 * fps) / min)
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0
    for (let i = lag; i < x.length; i++) sum += x[i]! * x[i - lag]!
    const bpm = (60 * fps) / lag
    const weight = Math.exp(-0.5 * (Math.log2(bpm / 120) / 0.9) ** 2)
    const score = (sum / (x.length - lag)) * weight
    if (score > best) {
      best = score
      bestLag = lag
    }
  }
  if (!bestLag || best <= 0) return null
  return Math.round(((60 * fps) / bestLag) * 10) / 10
}

const cache = new Map<string, Promise<number | null>>()

/** 미리듣기 주소로 BPM을 구해요. 같은 주소는 한 번만 받아요. 실패하면 null */
export function estimateTempo(previewUrl: string): Promise<number | null> {
  const hit = cache.get(previewUrl)
  if (hit) return hit
  const job = (async () => {
    try {
      const res = await fetch(previewUrl)
      if (!res.ok) return null
      const data = await res.arrayBuffer()
      const ctx = new OfflineAudioContext(1, 1, 22050)
      const audio = await ctx.decodeAudioData(data)
      return tempoFromEnvelope(onsetEnvelope(audio.getChannelData(0), audio.sampleRate))
    } catch {
      return null
    }
  })()
  cache.set(previewUrl, job)
  // Try again the next time the song plays, the network may have been down
  void job.then((bpm) => bpm === null && cache.delete(previewUrl))
  return job
}
