"use client"

import { useAppleMusic } from "@/components/apple/apple-music-provider"
import { LOGO_BARS, LOGO_STROKE } from "@/components/logo"
import { useT } from "@/lib/i18n/locale"
import { cn } from "@/lib/utils"
import { CloseButton, useTitlebar } from "./recap-shell"
import styles from "./recap.module.css"

export function LogoBars({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <path d={LOGO_BARS} fill="none" stroke="currentColor" strokeWidth={LOGO_STROKE} strokeLinecap="round" />
    </svg>
  )
}

/** One message in the middle of the screen, for everything that is not the cards */
export function RecapMessage({
  title,
  note,
  action,
  busy = false,
  onClose,
}: {
  title: string
  note?: string
  action?: { label: string; onClick: () => void }
  busy?: boolean
  onClose: () => void
}) {
  const ref = useTitlebar(false)
  return (
    <div ref={ref} className={styles.stage}>
      <header data-drag className={cn(styles.head, "desktop-caption-inset desktop-traffic-inset")}>
        <CloseButton onClose={onClose} />
      </header>
      <div className={styles.message}>
        <LogoBars className={cn(styles.messageMark, busy && styles.pulse)} />
        <div role="status">
          <h1>{title}</h1>
          {note && <p>{note}</p>}
        </div>
        {action && (
          <button type="button" onClick={action.onClick} className={styles.button}>
            {action.label}
          </button>
        )}
      </div>
    </div>
  )
}

/** Not connected, or the connection was lost */
export function RecapSignedOut({ expired, onClose }: { expired: boolean; onClose: () => void }) {
  const { status, connect, reconnect, connectionLost } = useAppleMusic()
  const t = useT()
  if (status === "unavailable" || status === "error") {
    const unavailable = status === "unavailable"
    return (
      <RecapMessage
        title={unavailable ? t.apple.preparing : t.apple.loadFailed}
        note={unavailable ? undefined : t.apple.refresh}
        onClose={onClose}
      />
    )
  }
  if (expired || connectionLost) {
    return (
      <RecapMessage
        title={t.apple.disconnected}
        note={t.recap.connectTitle}
        action={{ label: t.apple.reconnect, onClick: () => void reconnect() }}
        onClose={onClose}
      />
    )
  }
  return (
    <RecapMessage
      title={t.recap.connectTitle}
      action={{ label: t.apple.connect, onClick: () => void connect() }}
      onClose={onClose}
    />
  )
}
