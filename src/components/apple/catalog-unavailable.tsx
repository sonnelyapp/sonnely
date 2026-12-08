import { isAppleMusicConfigured } from "@/lib/apple/token"

/** Apple Music 데이터를 못 불러왔을 때 (가입 전이라 키가 없거나, Apple 서버 문제) */
export function CatalogUnavailable() {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed px-6 py-14 text-center">
      <p className="text-base font-bold">
        {isAppleMusicConfigured ? "Apple Music을 불러오지 못했어요" : "Apple Music 연결 준비 중이에요"}
      </p>
      <p className="max-w-sm text-sm text-muted-foreground">
        {isAppleMusicConfigured
          ? "잠시 후 새로고침해 주세요."
          : "Apple Music 키를 설정하면 차트와 검색, 앨범을 여기서 볼 수 있어요."}
      </p>
    </div>
  )
}
