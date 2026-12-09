import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { ImageResponse } from "next/og"

import { LogoSvg } from "./logo-svg"

// 공유 미리보기 그림은 로고와 이름만 (사용자 요청, 2026-12-10)
export const alt = "Sonnely"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

// 글꼴은 저장소 assets/fonts 에 둬요 (Pretendard, SIL OFL). node_modules 에서 읽으면
// Vercel 서버에 pnpm 바로가기(symlink)가 없어서 파일을 못 찾아요 (ENOENT → 500)
const extraBoldPath = join(process.cwd(), "assets/fonts/Pretendard-ExtraBold.otf")

export default async function OpengraphImage() {
  const extraBold = await readFile(extraBoldPath)

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 28,
          background: "radial-gradient(circle at 85% 15%, #26262a 0%, #0b0b0c 55%)",
          color: "#f5f6f8",
          fontFamily: "Pretendard",
        }}
      >
        <LogoSvg size={150} />
        <span style={{ fontSize: 132, fontWeight: 800, letterSpacing: -4 }}>Sonnely</span>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: "Pretendard", data: extraBold, style: "normal", weight: 800 }],
    }
  )
}
