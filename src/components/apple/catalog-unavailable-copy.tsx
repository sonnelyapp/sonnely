"use client"

import { useT } from "@/lib/i18n/locale"

/** Apple Music 데이터를 못 불러왔을 때 보이는 문구 (키 유무는 서버에서 넘겨요) */
export function CatalogUnavailableCopy({ configured }: { configured: boolean }) {
  const t = useT().apple
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed px-6 py-14 text-center">
      <p className="text-base font-bold">
        {configured ? t.catalogFailed : t.catalogPreparing}
      </p>
      <p className="max-w-sm text-sm text-muted-foreground">
        {configured ? t.catalogRefresh : t.catalogSetup}
      </p>
    </div>
  )
}
