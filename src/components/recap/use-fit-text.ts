"use client"

import { useLayoutEffect, useRef } from "react"

const STEP = 0.93

function overflows(el: HTMLElement): boolean {
  // Part of a line is only glyph height, not another line
  const slack = parseFloat(getComputedStyle(el).fontSize) * 0.4
  return el.scrollHeight - el.clientHeight > slack || el.scrollWidth - el.clientWidth > 1
}

/**
 * Shrinks a big heading until it fits its width and CSS max-height. The font size in CSS has to be multiplied
 * by var(--fit). Text that is still too long at the smallest size gets data-clamped.
 */
export function useFitText(text: string, min = 0.3) {
  const ref = useRef<HTMLHeadingElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    const card = el?.closest("section")
    if (!el || !card) return
    const fit = () => {
      let scale = 1
      el.removeAttribute("data-clamped")
      el.style.setProperty("--fit", "1")
      while (scale > min && overflows(el)) {
        scale = Math.max(min, scale * STEP)
        el.style.setProperty("--fit", scale.toFixed(3))
      }
      if (overflows(el)) el.setAttribute("data-clamped", "")
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(card)
    document.fonts.addEventListener("loadingdone", fit)
    return () => {
      observer.disconnect()
      document.fonts.removeEventListener("loadingdone", fit)
    }
  }, [text, min])

  return ref
}
