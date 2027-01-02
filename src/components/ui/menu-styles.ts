import { cn } from "@/lib/utils"

export const menuPopupClass = cn(
  "min-w-56 rounded-2xl bg-popover/80 backdrop-blur-2xl backdrop-saturate-150 p-1.5 text-popover-foreground shadow-xl ring-1 ring-foreground/10 outline-none",
  "max-h-[min(var(--available-height),22rem)] overflow-y-auto",
  "origin-(--transform-origin) transition-[scale,opacity] duration-150",
  "data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0"
)

export const menuItemClass = cn(
  "flex h-9 w-full cursor-default items-center gap-2.5 rounded-xl px-2.5 text-sm outline-none select-none",
  "data-[highlighted]:bg-muted data-[popup-open]:bg-muted data-[disabled]:opacity-50",
  "[&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground"
)
