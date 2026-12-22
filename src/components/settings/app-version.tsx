"use client"

import { LoaderCircle } from "lucide-react"

import { SettingsList } from "@/components/settings/settings-ui"
import { Button } from "@/components/ui/button"
import {
  canUpdateInApp,
  checkForUpdate,
  downloadHref,
  installUpdate,
  useDesktopApp,
  useUpdateState,
} from "@/lib/desktop-update"
import { useT } from "@/lib/i18n/locale"

const PLATFORM_NAMES: Record<string, string> = { win32: "Windows", darwin: "Mac", linux: "Linux" }

/**
 * 설정 맨 아래: 지금 쓰는 컴퓨터 앱 버전과 "업데이트 확인" 버튼. 컴퓨터 앱에서만 보여요.
 * 버튼은 앱 명령(check_update, install_update)을 불러요 (desktop/src-tauri/src/update.rs).
 * 0.4.0 이하 앱은 버전도, 그 명령도 없어서 버튼을 안 보여 줘요. Linux 앱(크롬 창)도 마찬가지예요.
 */
export function AppVersionSetting() {
  const app = useDesktopApp()
  const update = useUpdateState()
  const t = useT().settings.appVersion
  if (!app) return null
  const { platform, version } = app
  const name = PLATFORM_NAMES[platform] ?? platform
  const canUpdate = canUpdateInApp()

  const busy = update.status === "checking" || update.status === "installing"

  return (
    <SettingsList>
      {/* 안내·오류 줄이 버전 줄과 한 칸으로 보이게 묶어요 (SettingsList 는 칸마다 줄을 그어요) */}
      <div>
        <div className="flex min-h-13 items-center gap-3 px-4 py-2 text-[15px]">
          <span className="min-w-0 flex-1">
            {t.app(name)}
            <span className="block text-sm text-muted-foreground tabular-nums">
              {/* 0.4.0 이하 앱은 버전을 알려 주지 않아요 */}
              {version ? t.version(version) : t.oldVersion}
              {update.status === "latest" && ` · ${t.latest}`}
              {update.status === "available" && ` · ${t.available(update.version)}`}
            </span>
          </span>
          {canUpdate &&
            (update.status === "available" || update.status === "installing" ? (
              <Button size="sm" className="rounded-full" disabled={busy} onClick={() => void installUpdate()}>
                {update.status === "installing" && <LoaderCircle className="animate-spin" />}
                {update.status === "installing" ? t.installing : t.update}
              </Button>
            ) : (
              <Button
                size="sm"
                variant="outline"
                className="rounded-full"
                disabled={busy}
                onClick={() => void checkForUpdate()}
              >
                {update.status === "checking" && <LoaderCircle className="animate-spin" />}
                {update.status === "checking" ? t.checking : t.check}
              </Button>
            ))}
        </div>
        {update.status === "installing" && (
          <p className="px-4 pb-3 text-xs text-muted-foreground">
            {t.installingNote}
          </p>
        )}
        {update.status === "error" && (
          <p role="alert" className="px-4 pb-3 text-xs text-destructive">
            {t[update.message]}
            {(update.message === "installFailedLocation" || update.message === "installFailedUnknown") && (
              // target="_blank" opens a new window, which the desktop app sends to the default browser.
              <a
                href={downloadHref(platform)}
                target="_blank"
                rel="noreferrer"
                className="mt-1 block w-fit underline"
              >
                {t.downloadAgain}
              </a>
            )}
          </p>
        )}
      </div>
    </SettingsList>
  )
}
