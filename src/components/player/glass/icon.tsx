import { ICON_PATHS } from "./icon-paths"

export type GlassIconName = keyof typeof ICON_PATHS

export function GlassIcon({ name, className }: { name: GlassIconName; className?: string }) {
  return (
    <svg viewBox="0 0 256 256" fill="currentColor" aria-hidden className={className}>
      <path d={ICON_PATHS[name]} />
    </svg>
  )
}
