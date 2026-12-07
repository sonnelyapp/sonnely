"use client"

import { useEffect, useRef, useState } from "react"
import { Check, Link2, Share2 } from "lucide-react"

import { cn } from "@/lib/utils"

/**
 * 공유 버튼.
 * - 휴대폰: 기기 공유창(카카오톡, 메시지 등)을 바로 열어요
 * - 컴퓨터: 링크 복사 / X에 공유 메뉴를 보여줘요
 */
export function ShareButton({
  path,
  title,
  text,
  className,
}: {
  /** 공유할 페이지 주소 (예: /track/abc) */
  path: string
  title: string
  /** 공유할 때 같이 보낼 한 줄 */
  text: string
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)

  // 바깥을 누르거나 Esc를 누르면 메뉴를 닫아요
  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", onPointer)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onPointer)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  const url = () => new URL(path, window.location.origin).href

  async function onClick() {
    // 손가락으로 쓰는 기기에서만 기기 공유창을 써요 (컴퓨터 공유창은 쓰기 불편해서)
    const touch = window.matchMedia("(pointer: coarse)").matches
    if (touch && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url: url() })
      } catch {
        // 공유창을 닫은 경우 등은 그냥 넘어가요
      }
      return
    }
    setOpen((o) => !o)
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url())
      setCopied(true)
      setTimeout(() => {
        setCopied(false)
        setOpen(false)
      }, 1200)
    } catch {
      // 복사가 막힌 브라우저에서는 주소를 직접 보여줘요
      window.prompt("이 주소를 복사해 주세요", url())
    }
  }

  const xHref = () =>
    `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url())}`

  const itemClass =
    "flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-sm hover:bg-muted [&_svg]:size-4 [&_svg]:text-muted-foreground"

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        onClick={onClick}
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          "inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold text-muted-foreground transition-colors hover:border-foreground/30 hover:text-foreground",
          className
        )}
      >
        <Share2 className="size-4" aria-hidden />
        공유
      </button>

      {open && (
        <div
          role="menu"
          className="absolute top-full left-0 z-30 mt-2 w-48 animate-in rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-2xl duration-150 fade-in zoom-in-95"
        >
          <button type="button" role="menuitem" onClick={copyLink} className={itemClass}>
            {copied ? <Check className="!text-primary" /> : <Link2 />}
            {copied ? "링크를 복사했어요" : "링크 복사"}
          </button>
          <a
            role="menuitem"
            href={xHref()}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className={itemClass}
          >
            <XLogo />X에 공유
          </a>
        </div>
      )}
    </div>
  )
}

function XLogo() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  )
}
