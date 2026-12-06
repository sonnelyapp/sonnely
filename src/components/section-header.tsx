/** 홈 등에서 쓰는 구역 제목. 설명은 제목 옆에 작게 붙어요 */
export function SectionHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div className="flex items-baseline gap-3">
      <h2 className="shrink-0 text-xl font-bold tracking-tight">{title}</h2>
      {description && <p className="truncate text-sm text-muted-foreground">{description}</p>}
    </div>
  )
}
