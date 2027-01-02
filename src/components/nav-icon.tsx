import { cn } from "@/lib/utils"
import { NAV_ICON_PATHS } from "./nav-icon-paths"

export type NavIconName = keyof typeof NAV_ICON_PATHS

/** Menu icon. It is filled in for the page that is open */
export function NavIcon({ name, active = false, className }: { name: NavIconName; active?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 256 256" fill="currentColor" aria-hidden className={cn("size-5 shrink-0", className)}>
      <path d={NAV_ICON_PATHS[name][active ? "filled" : "line"]} />
    </svg>
  )
}
