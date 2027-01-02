import type { ComponentProps, ReactNode } from "react"

import { cn } from "@/lib/utils"
import styles from "./glass.module.css"
import { GlassIcon, type GlassIconName } from "./icon"

type Props = Omit<ComponentProps<"button">, "children"> & {
  label: string
  icon?: GlassIconName
  big?: boolean
  /** Instead of an icon. Plain text makes the button a pill */
  children?: ReactNode
  /** For buttons that stay on, such as shuffle */
  on?: boolean
}

/** Round see-through button. Every button on the now playing screen uses it */
export function GlassButton({ label, icon, big, children, on, className, ...props }: Props) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={on}
      data-big={big ? "" : undefined}
      data-pill={typeof children === "string" ? "" : undefined}
      {...props}
      className={cn(styles.button, className)}
    >
      {icon ? <GlassIcon name={icon} /> : children}
    </button>
  )
}
