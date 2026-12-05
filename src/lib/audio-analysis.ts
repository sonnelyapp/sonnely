/**
 * 브라우저에서 음원 파일을 읽어 곡 길이와 파형을 계산해요.
 * 서버로 보내기 전에 계산해서, 서버는 무거운 음원 처리를 하지 않아도 돼요.
 */
export type AudioAnalysis = {
  durationSec: number
  /** 0~1 사이 막대 높이 */
  waveform: number[]
}

export async function analyzeAudio(file: File, bars = 120): Promise<AudioAnalysis> {
  const data = await file.arrayBuffer()
  const ctx = new AudioContext()
  try {
    const audio = await ctx.decodeAudioData(data)
    const channel = audio.getChannelData(0)
    const blockSize = Math.max(1, Math.floor(channel.length / bars))

    const peaks: number[] = []
    for (let i = 0; i < bars; i++) {
      const start = i * blockSize
      const end = Math.min(start + blockSize, channel.length)
      let sum = 0
      // 블록 안에서 일부만 샘플링해도 모양은 충분히 나와요
      const step = Math.max(1, Math.floor((end - start) / 400))
      let count = 0
      for (let j = start; j < end; j += step) {
        sum += channel[j] * channel[j]
        count++
      }
      peaks.push(count > 0 ? Math.sqrt(sum / count) : 0)
    }

    const max = Math.max(...peaks, 0.0001)
    return {
      durationSec: audio.duration,
      waveform: peaks.map((p) => Math.round((p / max) * 1000) / 1000),
    }
  } finally {
    await ctx.close()
  }
}

/** 브라우저마다 MP3 형식 이름이 달라서 audio/mpeg로 맞춰요 */
export function normalizeAudioType(file: File): string | null {
  const type = file.type.toLowerCase()
  if (type === "audio/mpeg" || type === "audio/mp3") return "audio/mpeg"
  if (type === "" && file.name.toLowerCase().endsWith(".mp3")) return "audio/mpeg"
  return null
}
