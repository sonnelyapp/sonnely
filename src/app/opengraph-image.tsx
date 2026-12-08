import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { ImageResponse } from "next/og"

import { LogoSvg } from "./logo-svg"

/** 카카오톡 등에 사이트 주소를 붙였을 때 나오는 기본 미리보기 이미지 */
export const alt = "Sonnely — Apple Music을 더 즐겁게"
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
          background: "radial-gradient(circle at 85% 15%, #251743 0%, #0b0b0c 55%)",
          color: "#f5f6f8",
          fontFamily: "Pretendard",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <LogoSvg size={84} />
          <span style={{ fontSize: 56, fontWeight: 800, letterSpacing: -1 }}>Sonnely</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", fontSize: 92, fontWeight: 800, letterSpacing: -3 }}>
            Apple Music을&nbsp;<span style={{ color: "#af87ff" }}>더 즐겁게</span>
          </div>
          <div style={{ fontSize: 36, fontWeight: 500, color: "#a4a8b3" }}>
            차트, 검색, 내 보관함을 예쁜 재생 화면으로 들어요.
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
