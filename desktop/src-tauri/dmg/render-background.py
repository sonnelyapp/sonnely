"""
Sonnely macOS DMG 배경 PNG를 만들어요.

Finder가 앱·Applications 아이콘을 위에 그리므로, 여기에는 제목·화살표·분위기만 넣어요.
아이콘 라벨이 거의 검정이라 밝은 바탕이어야 해요.

출력: background.png (1320×800, ~144dpi → Finder에서 660×400pt)
다시 만들 때: python render-background.py
"""

from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

# Finder 창 크기(pt). 레티나는 2배 픽셀 + 144dpi
W, H = 660, 400
SCALE = 2
PW, PH = W * SCALE, H * SCALE
# 스크롤바가 안 뜨게 창보다 아주 살짝 작게 보이게 (Lifetime Labs 팁)
DPI = (144.07, 144.07)

# tauri.conf.json 의 appPosition / applicationFolderPosition 과 맞춰요
APP = (180, 200)
APPS = (480, 200)

OUT = Path(__file__).with_name("background.png")


def font(size: int, *, bold: bool = False, hangul: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
  size *= SCALE
  # 한글은 Noto/맑은 고딕, 영문은 Segoe. Mac·Linux 빌드 머신용 후보도 넣어요
  if hangul:
    candidates = [
      "C:/Windows/Fonts/NotoSansKR-VF.ttf",
      "C:/Windows/Fonts/malgunbd.ttf" if bold else "C:/Windows/Fonts/malgun.ttf",
      "/System/Library/Fonts/AppleSDGothicNeo.ttc",
      "/Library/Fonts/AppleGothic.ttf",
      "/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc",
    ]
  else:
    candidates = [
      "C:/Windows/Fonts/segoeuib.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf",
      "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
      "/System/Library/Fonts/SFNS.ttf",
      "/System/Library/Fonts/Helvetica.ttc",
      "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
  for path in candidates:
    try:
      return ImageFont.truetype(path, size=size)
    except OSError:
      continue
  return ImageFont.load_default()


def lerp(a: float, b: float, t: float) -> float:
  return a + (b - a) * t


def paint_backdrop(img: Image.Image) -> None:
  """차가운 밝은 회색 그라데이션 + 아주 옅은 비네트."""
  px = img.load()
  assert px is not None
  for y in range(PH):
    ty = y / (PH - 1)
    for x in range(PW):
      tx = x / (PW - 1)
      # 위에서 아래로 살짝 진해지고, 가운데는 조금 더 밝아요
      r = lerp(248, 236, ty) + 4 * math.sin(tx * math.pi)
      g = lerp(250, 240, ty) + 3 * math.sin(tx * math.pi)
      b = lerp(252, 246, ty) + 2 * math.sin(tx * math.pi)
      # 모서리만 아주 살짝 어둡게
      edge = min(tx, 1 - tx, ty, 1 - ty)
      shade = max(0.0, 1 - edge * 6) * 10
      px[x, y] = (
        int(max(0, min(255, r - shade))),
        int(max(0, min(255, g - shade))),
        int(max(0, min(255, b - shade))),
      )


def soft_blob(draw_base: Image.Image, cx: int, cy: int, radius: int, color: tuple[int, int, int, int]) -> None:
  layer = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
  d = ImageDraw.Draw(layer)
  d.ellipse((cx - radius, cy - radius, cx + radius, cy + radius), fill=color)
  layer = layer.filter(ImageFilter.GaussianBlur(radius // 3))
  draw_base.alpha_composite(layer)


def draw_arrow(base: Image.Image) -> None:
  """왼쪽(앱) → 오른쪽(Applications) 부드러운 화살표."""
  layer = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
  d = ImageDraw.Draw(layer)

  x0 = (APP[0] + 70) * SCALE
  x1 = (APPS[0] - 70) * SCALE
  y = APP[1] * SCALE
  stroke = 5 * SCALE
  color = (40, 44, 54, 150)

  # 살짝 아치인 곡선
  steps = 48
  pts: list[tuple[float, float]] = []
  for i in range(steps + 1):
    t = i / steps
    x = lerp(x0, x1, t)
    arch = -18 * SCALE * math.sin(t * math.pi)
    pts.append((x, y + arch))

  d.line(pts, fill=color, width=stroke, joint="curve")

  # 화살촉
  tip = pts[-1]
  left = (tip[0] - 16 * SCALE, tip[1] - 11 * SCALE)
  right = (tip[0] - 16 * SCALE, tip[1] + 11 * SCALE)
  d.polygon([tip, left, right], fill=color)

  base.alpha_composite(layer)


def draw_eq_mark(base: Image.Image, cx: int, cy: int, size: int, alpha: int) -> None:
  """Sonnely 막대 로고를 아주 옅게 (장식용, 아이콘 자리와 겹치지 않게)."""
  layer = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
  d = ImageDraw.Draw(layer)
  heights = [0.45, 0.7, 1.0, 0.7, 0.45]
  bar_w = size * 0.12
  gap = size * 0.08
  total = len(heights) * bar_w + (len(heights) - 1) * gap
  x = cx - total / 2
  color = (30, 34, 44, alpha)
  for h in heights:
    bh = size * h
    x0, y0 = x, cy - bh / 2
    d.rounded_rectangle((x0, y0, x0 + bar_w, y0 + bh), radius=bar_w / 2, fill=color)
    x += bar_w + gap
  base.alpha_composite(layer)


def centered_text(
  draw: ImageDraw.ImageDraw,
  text: str,
  y: int,
  fnt: ImageFont.ImageFont,
  fill: tuple[int, int, int, int],
) -> None:
  bbox = draw.textbbox((0, 0), text, font=fnt)
  tw = bbox[2] - bbox[0]
  draw.text(((PW - tw) / 2, y), text, font=fnt, fill=fill)


def main() -> None:
  rgb = Image.new("RGB", (PW, PH))
  paint_backdrop(rgb)
  base = rgb.convert("RGBA")

  # 분위기용 soft blob (아이콘 자리 피해서)
  soft_blob(base, PW // 2, int(PH * 0.15), int(220 * SCALE), (210, 220, 235, 70))
  soft_blob(base, int(PW * 0.15), int(PH * 0.85), int(160 * SCALE), (200, 210, 230, 50))
  soft_blob(base, int(PW * 0.88), int(PH * 0.8), int(140 * SCALE), (190, 205, 225, 45))

  # 우측 아래 옅은 마크 (아이콘·라벨과 겹치지 않게)
  draw_eq_mark(base, int(PW * 0.9), int(PH * 0.88), int(56 * SCALE), 28)

  draw_arrow(base)

  draw = ImageDraw.Draw(base)
  centered_text(draw, "Sonnely", int(36 * SCALE), font(36, bold=True), (28, 32, 42, 235))
  centered_text(
    draw,
    "Drag to Applications",
    int(78 * SCALE),
    font(15),
    (90, 96, 110, 210),
  )
  centered_text(
    draw,
    "Applications 폴더로 끌어다 놓으세요",
    int(100 * SCALE),
    font(12, hangul=True),
    (120, 126, 138, 180),
  )

  out = base.convert("RGB")
  out.save(OUT, "PNG", dpi=DPI)
  print(f"wrote {OUT} ({PW}x{PH} @ {DPI[0]}dpi)")


if __name__ == "__main__":
  main()
