import { cacheLife } from "next/cache"

import { RELEASES } from "@/lib/downloads"

// 서버에서만 써요 (다운로드 버튼은 클라이언트 컴포넌트라 "use cache" 함수를 downloads.ts 와 나눴어요)

/** 자동 업데이트 정보 파일. 새 버전을 낼 때마다 CI가 최신 Release에 올려요 (desktop.yml) */
const LATEST_JSON = `${RELEASES}/latest.json`

/**
 * 지금 받을 수 있는 컴퓨터 앱 버전 (latest.json). 다운로드 화면에 보여 줘요.
 * 10분마다 다시 읽어서 새 버전을 내면 따로 배포하지 않아도 바뀌어요. 못 읽으면 null (버전 표시만 빠져요)
 */
export async function latestDesktopVersion(): Promise<string | null> {
  "use cache"
  cacheLife({ stale: 300, revalidate: 600, expire: 86400 })
  try {
    const res = await fetch(LATEST_JSON)
    if (!res.ok) return null
    const { version } = (await res.json()) as { version?: unknown }
    return typeof version === "string" && /^\d+\.\d+\.\d+$/.test(version) ? version : null
  } catch (error) {
    console.error(error)
    return null
  }
}
