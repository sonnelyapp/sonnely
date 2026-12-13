import { isAppleMusicConfigured } from "@/lib/apple/token"

import { CatalogUnavailableCopy } from "./catalog-unavailable-copy"

/** Apple Music 데이터를 못 불러왔을 때 (가입 전이라 키가 없거나, Apple 서버 문제) */
export function CatalogUnavailable() {
  return <CatalogUnavailableCopy configured={isAppleMusicConfigured} />
}
