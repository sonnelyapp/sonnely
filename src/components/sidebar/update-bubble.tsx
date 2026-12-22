"use client"

import { useEffect, useState } from "react"
import { LoaderCircle } from "lucide-react"

import {
  canUpdateInApp,
  checkForUpdate,
  downloadHref,
  installUpdate,
  useDesktopApp,
  useUpdateState,
} from "@/lib/desktop-update"
import { useT } from "@/lib/i18n/locale"

declare global {
  interface Window {
    /** One-line message the desktop app shows at the top of the page (desktop/src-tauri/src/bridge.js) */
    __sonnelyNotice?: (text: string) => void
  }
}

/** The app starts its own download 8 seconds after launch. Asking later usually finds the file ready to install. */
const FIRST_CHECK_MS = 15_000
const RETRY_MS = 30 * 60_000
const CHECK_EVERY_MS = 6 * 60 * 60_000
/** "Later" hides the bubble this long, or until the next launch */
const LATER_MS = 24 * 60 * 60_000

/** How the desktop app's own "new version" message starts (update.rs) */
const NEW_VERSION_NOTICE = "새 버전("

const buttonClass = "h-8 rounded-full px-3 text-xs font-bold whitespace-nowrap transition-opacity hover:opacity-85"

/**
 * Speech bubble above the account area when the desktop app has a new version.
 * It lives on the web side, so it also reaches apps that were installed before it existed.
 */
export function UpdateBubble() {
  const app = useDesktopApp()
  const update = useUpdateState()
  const [closed, setClosed] = useState(false)
  // Settings can fail too; only follow an install that this bubble offered
  const [offered, setOffered] = useState<string | null>(null)
  const t = useT().settings.appVersion

  if (update.status === "available" && update.version !== offered) setOffered(update.version)

  const canCheck = Boolean(app?.version)
  useEffect(() => {
    if (!canCheck || !canUpdateInApp()) return
    let answeredAt = 0
    const check = async () => {
      const answered = await checkForUpdate({ quiet: true })
      if (answered) answeredAt = Date.now()
      return answered
    }
    const first = setTimeout(() => void check(), FIRST_CHECK_MS)
    const repeat = setInterval(() => {
      if (Date.now() - answeredAt >= CHECK_EVERY_MS) void check()
    }, RETRY_MS)

    const original = window.__sonnelyNotice
    if (original) {
      window.__sonnelyNotice = (text) => {
        if (!text.startsWith(NEW_VERSION_NOTICE)) return original(text)
        void check().then((answered) => {
          if (!answered) original(text)
        })
      }
    }
    return () => {
      clearTimeout(first)
      clearInterval(repeat)
      if (original) window.__sonnelyNotice = original
    }
  }, [canCheck])

  useEffect(() => {
    if (!closed) return
    const id = setTimeout(() => setClosed(false), LATER_MS)
    return () => clearTimeout(id)
  }, [closed])

  if (!app || closed || app.platform === "linux") return null
  const tooOld = !app.version
  const failed = update.status === "error" && update.message !== "checkFailed" ? update.message : null
  const installing = update.status === "installing"
  if (!tooOld && !(offered && (update.status === "available" || installing || failed))) return null

  const download = (
    // target="_blank" opens a new window, which the desktop app sends to the default browser.
    <a
      href={downloadHref(app.platform)}
      target="_blank"
      rel="noreferrer"
      className={`${buttonClass} inline-flex items-center bg-background text-foreground`}
    >
      {t.downloadAgain}
    </a>
  )

  return (
    <div
      role="status"
      className="absolute inset-x-3 bottom-[calc(100%-0.25rem)] z-10 animate-in rounded-2xl bg-foreground p-4 text-background shadow-xl duration-300 fade-in slide-in-from-bottom-2 motion-reduce:animate-none"
    >
      <p className="text-sm font-bold">{t.bubbleTitle}</p>
      <p className="mt-1 text-xs leading-relaxed break-keep text-background/75">
        {tooOld ? t.bubbleOldNote : installing ? t.installingNote : failed ? t[failed] : t.bubbleNote(offered ?? "")}
      </p>
      {installing ? (
        <p className="mt-3 flex h-8 items-center gap-2 text-xs font-bold">
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
          {t.installing}
        </p>
      ) : (
        <div className="mt-3 flex flex-wrap items-center gap-1">
          {tooOld || (failed && failed !== "installFailedNetwork") ? (
            download
          ) : (
            <button type="button" onClick={() => void installUpdate()} className={`${buttonClass} bg-background text-foreground`}>
              {failed ? t.tryAgain : t.updateNow}
            </button>
          )}
          <button type="button" onClick={() => setClosed(true)} className={`${buttonClass} text-background/75`}>
            {t.later}
          </button>
        </div>
      )}
      <span aria-hidden className="absolute right-6 -bottom-1.5 size-3.5 rotate-45 rounded-[3px] bg-foreground" />
    </div>
  )
}
