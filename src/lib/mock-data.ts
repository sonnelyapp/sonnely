/**
 * 임시 목업 데이터. Supabase를 연결하면 이 파일 대신 DB에서 곡을 불러와요.
 * 아티스트와 곡은 모두 가상의 이름이에요.
 */
import { GENRES } from "./genres"
import type { Artist, Track } from "./types"

const ARTISTS: Artist[] = [
  { id: "a1", name: "온새", handle: "onsae" },
  { id: "a2", name: "jaywalk", handle: "jaywalk" },
  { id: "a3", name: "민트초코단", handle: "mintchoco" },
  { id: "a4", name: "LUMI", handle: "lumi" },
  { id: "a5", name: "새벽세탁소", handle: "laundry4am" },
  { id: "a6", name: "코다리", handle: "codari" },
  { id: "a7", name: "hazel", handle: "hazel" },
  { id: "a8", name: "도토리밴드", handle: "dotori" },
  { id: "a9", name: "오후네시", handle: "4pm" },
  { id: "a10", name: "소금빵", handle: "saltbread" },
  { id: "a11", name: "NOVA SEOUL", handle: "novaseoul" },
  { id: "a12", name: "rookie k", handle: "rookiek" },
]

const TITLES = [
  "새벽 세시의 루프",
  "Neon Bus",
  "여름의 끝자락",
  "편의점 앞에서",
  "Lowkey",
  "파란 신호등",
  "Moonwalk Cafe",
  "지하철 2호선",
  "Paper Plane",
  "그때 그 골목",
  "Static Love",
  "밤산책",
  "Rooftop",
  "첫눈 오는 날",
  "Velvet Hour",
  "반지하 스튜디오",
  "Afterimage",
  "우리 동네 노을",
  "Late Check-in",
  "숨",
  "Coffee Break",
  "Sunday Tape",
  "흔들리는 버스",
  "Echo Room",
  "다시, 봄",
  "Midnight Ramen",
  "비 오는 연습실",
  "Golden Hour",
  "빈 방",
  "Last Train Home",
]

/** 항상 같은 결과가 나오는 난수 (새로고침해도 목업이 바뀌지 않게) */
function seededRandom(seed: number) {
  let t = seed
  return () => {
    t = (t + 0x6d2b79f5) | 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

function buildTracks(): Track[] {
  const rand = seededRandom(20261205)
  const now = Date.now()

  return TITLES.map((title, i) => {
    // 최근 곡이 많도록: 절반은 7일 이내, 나머지는 최대 60일 전
    const ageHours = i % 2 === 0 ? rand() * 24 * 7 : 24 * 7 + rand() * 24 * 53
    const popularity = Math.pow(rand(), 2.2) // 대부분은 작고, 몇 곡만 큼
    const uniqueListeners7d = Math.round(20 + popularity * 4000)
    const completes7d = Math.round(uniqueListeners7d * (0.3 + rand() * 0.5))
    const likes7d = Math.round(uniqueListeners7d * (0.03 + rand() * 0.12))

    return {
      id: `t${i + 1}`,
      title,
      artist: ARTISTS[i % ARTISTS.length],
      genre: GENRES[(i * 3 + Math.floor(rand() * 3)) % GENRES.length].id,
      durationSec: Math.round(140 + rand() * 120),
      createdAt: new Date(now - ageHours * 3_600_000).toISOString(),
      coverHue: Math.round(rand() * 360),
      stats: {
        loops: Math.round(uniqueListeners7d * (1.5 + rand() * 6)),
        likes: Math.round(likes7d * (1.2 + rand() * 3)),
        uniqueListeners7d,
        completes7d,
        likes7d,
      },
    }
  })
}

export const MOCK_TRACKS: Track[] = buildTracks()
