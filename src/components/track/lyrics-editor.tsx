"use client"

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react"
import { Loader2, Pause, Play, RotateCcw, Undo2 } from "lucide-react"

import { FormMessage } from "@/components/auth/auth-shell"
import { usePlayer } from "@/components/player/player-provider"
import { Button } from "@/components/ui/button"
import { saveLyrics } from "@/lib/lyrics/actions"
import {
  LYRICS_MAX_CHARS,
  type LyricLine,
  type Lyrics,
  activeLineIndex,
  formatStamp,
  serializeLyrics,
} from "@/lib/lyrics/format"
import { cn } from "@/lib/utils"

type Step = "write" | "sync"

function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
}

/**
 * 곡 관리: 가사 넣기 + 시간 맞추기.
 * 1) 가사를 붙여 넣고  2) 노래를 들으며 줄이 시작될 때마다 탭(스페이스)해서 시간을 찍어요.
 */
export function LyricsEditor({
  trackId,
  audioUrl,
  initial,
}: {
  trackId: string
  audioUrl?: string
  initial: Lyrics | null
}) {
  const [step, setStep] = useState<Step>("write")
  const [text, setText] = useState(() => initial?.lines.map((l) => l.text).join("\n") ?? "")
  const [times, setTimes] = useState<(number | null)[]>(() =>
    initial?.synced ? initial.lines.map((l) => l.time) : []
  )
  const [cursor, setCursor] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [saving, startSaving] = useTransition()

  const lines = useMemo(() => splitLines(text), [text])
  const stampedCount = lines.filter((_, i) => times[i] != null).length
  const allStamped = lines.length > 0 && stampedCount === lines.length

  function changeText(value: string) {
    setText(value)
    setSuccess(null)
    // 줄이 바뀌면 예전 시간은 맞지 않아서 지워요
    if (times.some((t) => t != null)) {
      setTimes([])
      setCursor(0)
    }
  }

  function save() {
    setError(null)
    setSuccess(null)
    let toSave: LyricLine[] = lines.map((t, i) => ({ time: allStamped ? (times[i] ?? null) : null, text: t }))

    if (allStamped) {
      const wrong = toSave.findIndex((l, i) => i > 0 && (l.time ?? 0) < (toSave[i - 1].time ?? 0))
      if (wrong > 0) {
        return setError(`${wrong + 1}번째 줄 시간이 앞 줄보다 빨라요. 그 줄을 눌러 다시 찍어 주세요.`)
      }
    } else if (stampedCount > 0) {
      const ok = window.confirm(
        `아직 ${lines.length}줄 중 ${stampedCount}줄만 시간을 맞췄어요.\n시간 없이 가사만 저장할까요?`
      )
      if (!ok) return
      toSave = lines.map((t) => ({ time: null, text: t }))
    }
    if (lines.length === 0 && initial) {
      if (!window.confirm("가사를 지울까요?")) return
    }

    startSaving(async () => {
      const result = await saveLyrics(trackId, serializeLyrics(toSave))
      if (!result.ok) return setError(result.error)
      setSuccess(
        lines.length === 0
          ? "가사를 지웠어요."
          : result.synced
            ? "저장했어요. 재생 화면에서 가사가 노래에 맞춰 넘어가요."
            : "저장했어요. 시간을 맞추면 재생 화면에서 가사가 노래에 맞춰 넘어가요."
      )
    })
  }

  return (
    <section className="flex flex-col gap-5 rounded-xl border p-5">
      <div>
        <h2 className="text-lg font-bold">가사</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          가사를 넣고 줄마다 시간을 맞추면, 재생 화면에서 노래에 맞춰 가사가 넘어가요.
        </p>
      </div>

      <div role="tablist" className="flex gap-1 rounded-lg bg-muted p-1 text-sm font-semibold">
        {(
          [
            { id: "write", label: "1. 가사 넣기" },
            { id: "sync", label: `2. 시간 맞추기${lines.length ? ` (${stampedCount}/${lines.length})` : ""}` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={step === t.id}
            disabled={t.id === "sync" && lines.length === 0}
            onClick={() => setStep(t.id)}
            className={cn(
              "flex-1 rounded-md px-3 py-2 transition-colors disabled:opacity-40",
              step === t.id
                ? "bg-background text-foreground shadow-sm dark:bg-input/60"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {step === "write" ? (
        <div className="flex flex-col gap-2">
          <textarea
            value={text}
            onChange={(e) => changeText(e.target.value)}
            rows={12}
            maxLength={LYRICS_MAX_CHARS}
            placeholder={"한 줄에 한 소절씩 적어 주세요.\n빈 줄은 저장할 때 빠져요."}
            disabled={saving}
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          />
          <p className="text-xs text-muted-foreground">
            {lines.length}줄 · 가사를 고치면 맞춰 둔 시간은 지워져요. 직접 쓴 가사만 넣어 주세요.
          </p>
        </div>
      ) : audioUrl ? (
        <SyncTool
          audioUrl={audioUrl}
          lines={lines}
          times={times}
          setTimes={setTimes}
          cursor={cursor}
          setCursor={setCursor}
        />
      ) : (
        <p className="rounded-lg bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
          음원이 없는 곡은 시간을 맞출 수 없어요.
        </p>
      )}

      <FormMessage error={error ?? undefined} success={success ?? undefined} />

      <Button type="button" onClick={save} disabled={saving} className="h-11 text-[15px]">
        {saving && <Loader2 className="animate-spin" />}
        가사 저장하기
      </Button>
    </section>
  )
}

/** 노래를 틀어 놓고 줄이 시작될 때마다 탭해서 시간을 찍는 도구 */
function SyncTool({
  audioUrl,
  lines,
  times,
  setTimes,
  cursor,
  setCursor,
}: {
  audioUrl: string
  lines: string[]
  times: (number | null)[]
  setTimes: React.Dispatch<React.SetStateAction<(number | null)[]>>
  cursor: number
  setCursor: React.Dispatch<React.SetStateAction<number>>
}) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const listRef = useRef<HTMLOListElement>(null)
  const player = usePlayer()
  const [playing, setPlaying] = useState(false)
  const [now, setNow] = useState(0)
  const [duration, setDuration] = useState(0)

  // 재생 중에는 화면 시계를 부드럽게 갱신해요
  useEffect(() => {
    if (!playing) return
    let id = 0
    const tick = () => {
      if (audioRef.current) setNow(audioRef.current.currentTime)
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing])

  // 지금 찍을 줄이 보이게 스크롤
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-line="${cursor}"]`)
    el?.scrollIntoView({ block: "center", behavior: "smooth" })
  }, [cursor])

  const togglePlay = useCallback(() => {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      // 아래 재생 바에서 다른 곡이 나오고 있으면 멈춰요
      if (player.isPlaying) player.toggle()
      void audio.play()
    } else {
      audio.pause()
    }
  }, [player])

  const seek = useCallback((sec: number) => {
    const audio = audioRef.current
    if (!audio) return
    audio.currentTime = Math.max(0, sec)
    setNow(audio.currentTime)
  }, [])

  const stamp = useCallback(() => {
    const audio = audioRef.current
    if (!audio || cursor >= lines.length) return
    if (audio.paused) {
      togglePlay()
      return
    }
    const t = audio.currentTime
    setTimes((prev) => {
      const next = [...prev]
      next[cursor] = t
      return next
    })
    setCursor((c) => Math.min(c + 1, lines.length))
  }, [cursor, lines.length, setCursor, setTimes, togglePlay])

  const undo = useCallback(() => {
    if (cursor === 0) return
    const target = cursor - 1
    setTimes((prev) => {
      const next = [...prev]
      next[target] = null
      return next
    })
    setCursor(target)
    // 되돌린 줄 조금 앞부터 다시 들려줘요
    const before = times[target - 1]
    if (before != null) seek(before)
  }, [cursor, seek, setCursor, setTimes, times])

  function restart() {
    if (!window.confirm("맞춘 시간을 모두 지우고 처음부터 할까요?")) return
    setTimes([])
    setCursor(0)
    seek(0)
  }

  function pickLine(i: number) {
    setCursor(i)
    const t = times[i] ?? times[i - 1]
    if (t != null) seek(t - 1.5)
  }

  // 스페이스: 지금 줄 시간 찍기, 백스페이스: 한 줄 되돌리기
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return
      if (e.code === "Space") {
        e.preventDefault()
        stamp()
      } else if (e.code === "Backspace") {
        e.preventDefault()
        undo()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [stamp, undo])

  const preview: LyricLine[] = lines.map((text, i) => ({ time: times[i] ?? null, text }))
  const allStamped = lines.length > 0 && lines.every((_, i) => times[i] != null)
  const singing = allStamped ? activeLineIndex(preview, now) : -1
  const done = cursor >= lines.length

  return (
    <div className="flex flex-col gap-4">
      <audio
        ref={audioRef}
        src={audioUrl}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onSeeked={(e) => setNow(e.currentTarget.currentTime)}
      />

      <div className="flex items-center gap-2">
        <Button type="button" size="icon" className="rounded-full" onClick={togglePlay} aria-label={playing ? "일시정지" : "재생"}>
          {playing ? <Pause className="fill-current" /> : <Play className="translate-x-px fill-current" />}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => seek(now - 3)}>
          -3초
        </Button>
        <span className="ml-1 font-mono text-sm tabular-nums">
          {formatStamp(now)}
          <span className="text-muted-foreground"> / {formatStamp(duration)}</span>
        </span>
        <Button type="button" variant="ghost" size="sm" className="ml-auto" onClick={restart}>
          <RotateCcw />
          처음부터
        </Button>
      </div>

      <ol ref={listRef} className="flex max-h-80 flex-col gap-0.5 overflow-y-auto rounded-lg border p-1.5">
        {lines.map((text, i) => {
          const t = times[i]
          return (
            <li key={i} data-line={i}>
              <button
                type="button"
                onClick={() => pickLine(i)}
                className={cn(
                  "flex w-full items-baseline gap-3 rounded-md px-2.5 py-1.5 text-left text-sm transition-colors",
                  i === cursor && !done
                    ? "bg-primary/15 font-semibold ring-1 ring-primary/50"
                    : i === singing
                      ? "bg-muted font-semibold"
                      : "hover:bg-muted"
                )}
              >
                <span className={cn("w-[4.5rem] shrink-0 font-mono text-xs tabular-nums", t == null ? "text-muted-foreground/60" : "text-primary")}>
                  {t == null ? "--:--.--" : formatStamp(t)}
                </span>
                <span className={cn(t == null && i !== cursor && "text-muted-foreground")}>{text}</span>
              </button>
            </li>
          )
        })}
      </ol>

      <div className="flex gap-2">
        <Button
          type="button"
          size="lg"
          className="h-14 flex-1 text-base"
          onClick={stamp}
          disabled={done}
        >
          {done ? "다 맞췄어요" : playing ? "지금 이 줄 시작! (스페이스)" : "재생하고 시작하기 (스페이스)"}
        </Button>
        <Button type="button" variant="outline" size="lg" className="h-14" onClick={undo} disabled={cursor === 0}>
          <Undo2 />
          되돌리기
        </Button>
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        노래를 들으면서 초록색 줄을 부르기 시작할 때 버튼(또는 스페이스)을 눌러요. 잘못 눌렀으면 되돌리기(백스페이스),
        특정 줄만 다시 하려면 그 줄을 누르세요. 다 맞추면 노래를 다시 틀어서 맞게 넘어가는지 확인할 수 있어요.
      </p>
    </div>
  )
}
