"use client"

import { type CSSProperties, type ReactNode, useId } from "react"
import { Select } from "@base-ui/react/select"
import { Check, ChevronsUpDown } from "lucide-react"

import { cn } from "@/lib/utils"
import styles from "./panel.module.css"

/** Marks popups of the now playing screen, so Esc closes them before the screen itself */
export const NOW_PLAYING_MENU_ATTR = "data-np-menu"

export function Toggle({
  label,
  note,
  title,
  on,
  onChange,
}: {
  label: string
  note?: string | null
  title?: string
  on: boolean
  onChange: (on: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      title={title}
      onClick={() => onChange(!on)}
      className={cn(styles.row, styles.toggle)}
    >
      <span>
        {label}
        {note && <small aria-live="polite">{note}</small>}
      </span>
      <i aria-hidden />
    </button>
  )
}

export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  const id = useId()
  return (
    <div className={styles.row}>
      <span id={id}>{label}</span>
      <Select.Root items={options} value={value} onValueChange={(next) => next !== null && onChange(next)} modal={false}>
        <Select.Trigger aria-labelledby={id} className={styles.choice}>
          <Select.Value />
          <ChevronsUpDown aria-hidden />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner align="end" sideOffset={4} collisionPadding={8} className="z-[80]">
            <Select.Popup {...{ [NOW_PLAYING_MENU_ATTR]: "" }} className={cn("np-dark", styles.options)}>
              {options.map((option) => (
                <Select.Item key={option.value} value={option.value} className={styles.option}>
                  <Select.ItemIndicator className={styles.check}>
                    <Check />
                  </Select.ItemIndicator>
                  <Select.ItemText>{option.label}</Select.ItemText>
                </Select.Item>
              ))}
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    </div>
  )
}

/** 0 to 1 */
export function Range({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <span className={styles.range} style={{ "--at": value } as CSSProperties}>
      <i aria-hidden />
      <input
        type="range"
        min={0}
        max={100}
        value={Math.round(value * 100)}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        aria-label={label}
      />
    </span>
  )
}

export function Slider(props: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <div className={styles.slider}>
      <span aria-hidden>{props.label}</span>
      <Range {...props} />
    </div>
  )
}

export function Group({ children }: { children: ReactNode }) {
  return <div className={styles.group}>{children}</div>
}
