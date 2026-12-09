import { cn } from "@/lib/utils"

/** Sonnely 로고 막대가 음악에 맞춰 움직이는 모양 (움직임 줄이기 설정이면 멈춰요) */
export function Equalizer({ className }: { className?: string }) {
  const bars = [0.45, 0.7, 1, 0.6, 0.5]

  return (
    <div className={cn("flex h-14 items-center gap-2", className)} aria-hidden>
      {bars.map((h, i) => (
        <span
          key={i}
          className="eq-bar w-2.5 rounded-full bg-current"
          style={{ height: `${h * 100}%`, animationDelay: `${i * -0.23}s` }}
        />
      ))}
    </div>
  )
}
