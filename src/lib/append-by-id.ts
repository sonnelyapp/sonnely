/** 이미 있는 아이디는 빼고 뒤에만 붙여요. 같은 목록이 페이지로 이어질 때 써요 */
export function appendById<T extends { id: string }>(prev: T[], next: T[]): T[] {
  if (next.length === 0) return prev
  const seen = new Set(prev.map((item) => item.id))
  const extra = next.filter((item) => !seen.has(item.id))
  return extra.length === 0 ? prev : [...prev, ...extra]
}
