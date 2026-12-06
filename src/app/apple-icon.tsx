import { ImageResponse } from "next/og"

import { LogoSvg } from "./logo-svg"

export const size = { width: 180, height: 180 }
export const contentType = "image/png"

/** 아이폰 홈 화면에 추가할 때 쓰는 아이콘 */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0b0b0c",
        }}
      >
        <LogoSvg size={132} />
      </div>
    ),
    size
  )
}
