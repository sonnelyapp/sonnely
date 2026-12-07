import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { ImageResponse } from "next/og"

import { genreLabel } from "@/lib/genres"
import { fetchTrack } from "@/lib/tracks"
import { LogoSvg } from "../../logo-svg"

/** 곡 링크를 카카오톡 등에 붙였을 때 나오는 미리보기 카드: 커버 + 제목 + 아티스트 */
export const alt = "Loop에서 듣기"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

const fontDir = join(process.cwd(), "node_modules/pretendard/dist/public/static")

export default async function TrackOpengraphImage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [track, extraBold, medium] = await Promise.all([
    fetchTrack(id),
    readFile(join(fontDir, "Pretendard-ExtraBold.otf")),
    readFile(join(fontDir, "Pretendard-Medium.otf")),
  ])

  const hue = track?.coverHue ?? 150
  const title = track?.title ?? "곡을 찾을 수 없어요"
  // 제목이 길면 글자를 줄여요
  const titleSize = title.length > 22 ? 56 : title.length > 12 ? 68 : 80

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          gap: 64,
          padding: 80,
          background: `radial-gradient(circle at 20% 30%, hsl(${hue} 55% 30%) 0%, #0b0b0c 65%)`,
          color: "#f5f6f8",
          fontFamily: "Pretendard",
        }}
      >
        {/* 커버: 이미지가 없으면 곡마다 다른 그라데이션 */}
        <div
          style={{
            width: 440,
            height: 440,
            flexShrink: 0,
            display: "flex",
            borderRadius: 28,
            overflow: "hidden",
            boxShadow: "0 30px 60px rgba(0,0,0,0.5)",
            background: `linear-gradient(135deg, hsl(${hue} 60% 62%), hsl(${hue + 50} 55% 26%))`,
          }}
        >
          {track?.coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element -- 이미지 생성용이라 next/image를 못 써요
            <img src={track.coverUrl} alt="" width={440} height={440} style={{ objectFit: "cover" }} />
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0, gap: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <LogoSvg size={52} />
            <span style={{ fontSize: 36, fontWeight: 800, letterSpacing: -1 }}>loop</span>
          </div>
          <div
            style={{
              display: "flex",
              fontSize: titleSize,
              fontWeight: 800,
              letterSpacing: -2,
              lineHeight: 1.15,
              marginTop: 24,
            }}
          >
            {title}
          </div>
          {track && (
            <div style={{ display: "flex", fontSize: 38, fontWeight: 500, color: "#c9ccd3" }}>
              {track.artist.name}
            </div>
          )}
          {track && (
            <div style={{ display: "flex", alignItems: "center", gap: 14, marginTop: 20 }}>
              <span
                style={{
                  display: "flex",
                  fontSize: 26,
                  fontWeight: 500,
                  padding: "8px 18px",
                  borderRadius: 999,
                  background: "rgba(255,255,255,0.12)",
                }}
              >
                {genreLabel(track.genre)}
              </span>
              <span
                style={{
                  display: "flex",
                  fontSize: 26,
                  fontWeight: 800,
                  padding: "8px 20px",
                  borderRadius: 999,
                  background: "#1fcb75",
                  color: "#0b0b0c",
                }}
              >
                ▶ Loop에서 듣기
              </span>
            </div>
          )}
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Pretendard", data: extraBold, style: "normal", weight: 800 },
        { name: "Pretendard", data: medium, style: "normal", weight: 500 },
      ],
    }
  )
}
