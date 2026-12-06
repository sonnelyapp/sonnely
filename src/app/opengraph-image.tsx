import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { ImageResponse } from "next/og"

/** 카카오톡 등에 사이트 주소를 붙였을 때 나오는 기본 미리보기 이미지 */
export const alt = "Loop — 무명도 차트에 오르는 곳"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

const fontDir = join(process.cwd(), "node_modules/pretendard/dist/public/static")

export default async function OpengraphImage() {
  const [extraBold, medium] = await Promise.all([
    readFile(join(fontDir, "Pretendard-ExtraBold.otf")),
    readFile(join(fontDir, "Pretendard-Medium.otf")),
  ])

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: "radial-gradient(circle at 85% 15%, #2f3b14 0%, #101114 55%)",
          color: "#f5f6f8",
          fontFamily: "Pretendard",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 18,
              background: "#c9ee4f",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg
              width="44"
              height="44"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#1d2410"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m2 9 3-3 3 3" />
              <path d="M13 18H7a2 2 0 0 1-2-2V6" />
              <path d="m22 15-3 3-3-3" />
              <path d="M11 6h6a2 2 0 0 1 2 2v10" />
            </svg>
          </div>
          <span style={{ fontSize: 56, fontWeight: 800, letterSpacing: -1 }}>loop</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", fontSize: 92, fontWeight: 800, letterSpacing: -3 }}>
            무명도&nbsp;<span style={{ color: "#c9ee4f" }}>차트</span>에 오르는 곳
          </div>
          <div style={{ fontSize: 36, fontWeight: 500, color: "#a4a8b3" }}>
            팔로워 수가 아니라 곡에 대한 반응으로 올라가요.
          </div>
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
