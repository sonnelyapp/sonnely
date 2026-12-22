"use client"

import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"

import { type Dictionary, useT } from "@/lib/i18n/locale"

import { usePlayer } from "./player-provider"

const SEEK_STEP_SEC = 10
const VOLUME_STEP = 0.1

/** 설정 화면에 보여 주는 단축키 목록 (이름은 사전 settings.shortcuts) */
const SHORTCUTS: { keys: string[]; label: Exclude<keyof Dictionary["settings"]["shortcuts"], "heading"> }[] = [
  { keys: ["Space"], label: "playPause" },
  { keys: ["←", "→"], label: "seek" },
  { keys: ["Shift", "←", "→"], label: "track" },
  { keys: ["Shift", "↑", "↓"], label: "volume" },
  { keys: ["M"], label: "mute" },
  { keys: ["/"], label: "search" },
]

/** 글자를 치는 중이면 단축키를 쓰지 않아요 */
function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || target.closest("input, textarea, select") !== null
}

/** 스페이스·화살표를 스스로 쓰는 요소(버튼, 슬라이더, 메뉴)에 초점이 있으면 그 요소에 맡겨요 */
function ownsKey(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.closest(
      'button, a[href], summary, [role="slider"], [role="menu"], [role="menuitem"], [role="menuitemradio"], [role="option"], [role="radio"], [role="tab"], [role="listbox"]'
    ) !== null
  )
}

function focusSearch(): boolean {
  const box = [...document.querySelectorAll<HTMLInputElement>('input[type="search"]')].find(
    (el) => el.getClientRects().length > 0
  )
  if (!box) return false
  box.focus()
  box.select()
  return true
}

/**
 * 어느 화면에서든 쓰는 재생 단축키예요 (Apple Music 컴퓨터 앱처럼).
 * 화면에는 아무것도 그리지 않아요.
 */
export function KeyboardShortcuts() {
  const player = usePlayer()
  const router = useRouter()
  const latest = useRef({ player, router })
  useEffect(() => {
    latest.current = { player, router }
  })
  /** 음소거를 풀 때 돌아갈 음량. 버튼이나 슬라이더로 음소거한 경우에도 그 전 음량을 기억해요 */
  const unmuteTo = useRef(player.volume > 0 ? player.volume : 0.8)
  useEffect(() => {
    if (player.volume > 0) unmuteTo.current = player.volume
  }, [player.volume])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return
      if (isTyping(e.target)) return
      const { player: p, router: r } = latest.current

      if (e.key === "/") {
        e.preventDefault()
        if (!focusSearch()) r.push("/search")
        return
      }
      if (e.key === "m" || e.key === "M" || e.key === "ㅡ") {
        if (e.shiftKey) return
        if (p.volume > 0) {
          unmuteTo.current = p.volume
          p.setVolume(0)
        } else {
          p.setVolume(unmuteTo.current || 1)
        }
        return
      }

      if (ownsKey(e.target)) return
      if (!p.current) return

      if (e.key === " " && !e.shiftKey) {
        e.preventDefault()
        if (!e.repeat) p.toggle()
        return
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault()
        const forward = e.key === "ArrowRight"
        if (e.shiftKey) {
          if (!e.repeat) (forward ? p.next : p.prev)()
        } else {
          p.seek(p.position + (forward ? SEEK_STEP_SEC : -SEEK_STEP_SEC))
        }
        return
      }
      if (e.shiftKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        e.preventDefault()
        const step = e.key === "ArrowUp" ? VOLUME_STEP : -VOLUME_STEP
        p.setVolume(Math.round((p.volume + step) * 10) / 10)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  return null
}

/** 설정 화면의 단축키 안내. 키보드가 없는 휴대폰에서는 숨겨요 */
export function ShortcutsSetting() {
  const t = useT().settings.shortcuts
  return (
    <section className="hidden flex-col gap-2 md:flex">
      <h2 className="px-1 text-sm font-semibold text-muted-foreground">{t.heading}</h2>
      <dl className="divide-y overflow-hidden rounded-2xl border bg-card dark:divide-white/8 dark:border-transparent">
        {SHORTCUTS.map(({ keys, label }) => (
          <div key={label} className="flex min-h-12 items-center px-4 text-[15px]">
            <dt className="sr-only">{keys.join(" ")}</dt>
            <dd>{t[label]}</dd>
            <span className="ml-auto flex items-center gap-1" aria-hidden>
              {keys.map((key) => (
                <kbd
                  key={key}
                  className="min-w-6 rounded-md border bg-muted px-1.5 py-0.5 text-center font-sans text-xs text-muted-foreground"
                >
                  {key}
                </kbd>
              ))}
            </span>
          </div>
        ))}
      </dl>
    </section>
  )
}
