/**
 * 사진 가운데를 정사각형으로 잘라 px 크기 JPG로 줄여요.
 * 휴대폰 사진(수 MB)도 수십 KB로 줄어서 빨리 올라가요.
 */
export async function toSquareJpeg(file: Blob, px: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  try {
    const side = Math.min(bitmap.width, bitmap.height)
    const out = Math.min(px, side)
    const canvas = document.createElement("canvas")
    canvas.width = out
    canvas.height = out
    const ctx = canvas.getContext("2d")
    if (!ctx) throw new Error("canvas")
    // 투명한 PNG는 JPG로 바뀌면서 검게 되니 어두운 회색으로 깔아요
    ctx.fillStyle = "#27272a"
    ctx.fillRect(0, 0, out, out)
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      out,
      out
    )
    return await new Promise((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/jpeg", 0.88)
    )
  } finally {
    bitmap.close()
  }
}
