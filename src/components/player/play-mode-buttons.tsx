"use client"

import { Repeat, Repeat1, Shuffle } from "lucide-react"

import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"
import { usePlayer } from "./player-provider"

/** 켜져 있으면 진하게 + 아래 점. 꺼져 있으면 흐리게. 라디오는 순서를 라디오가 정해서 못 눌러요 */
function ModeButton({
  on,
  label,
  onClick,
  className,
  children,
}: {
  on: boolean
  label: string
  onClick: () => void
  className?: string
  children: React.ReactNode
}) {
  const radio = usePlayer().station !== null
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={radio}
      aria-label={label}
      aria-pressed={on}
      title={label}
      className={cn(
        "relative grid place-items-center rounded-full transition-colors hover:bg-foreground/10 disabled:pointer-events-none disabled:opacity-35",
        on ? "text-foreground" : "text-muted-foreground hover:text-foreground",
        className
      )}
    >
      {children}
      {on && <span className="absolute bottom-0.5 size-1 rounded-full bg-current" aria-hidden />}
    </button>
  )
}

export function ShuffleButton({ className, iconClassName }: { className?: string; iconClassName?: string }) {
  const { shuffle, toggleShuffle } = usePlayer()
  const t = useT().player
  return (
    <ModeButton
      on={shuffle}
      label={shuffle ? t.shuffleOff : t.shuffleOn}
      onClick={toggleShuffle}
      className={className}
    >
      <Shuffle className={cn("size-4", iconClassName)} />
    </ModeButton>
  )
}

export function RepeatButton({ className, iconClassName }: { className?: string; iconClassName?: string }) {
  const { repeat, cycleRepeat } = usePlayer()
  const t = useT().player
  const Icon = repeat === "one" ? Repeat1 : Repeat
  return (
    <ModeButton
      on={repeat !== "off"}
      label={`${t.repeat[repeat]} (${t.repeatHint})`}
      onClick={cycleRepeat}
      className={className}
    >
      <Icon className={cn("size-4", iconClassName)} />
    </ModeButton>
  )
}
