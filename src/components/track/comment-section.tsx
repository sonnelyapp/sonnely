"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { Loader2, Trash2 } from "lucide-react"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { COMMENT_MAX_LENGTH } from "@/lib/comment-limits"
import { addComment, deleteComment } from "@/lib/comments/actions"
import type { Comment } from "@/lib/comments"
import { timeAgo } from "@/lib/format"

/** 곡 페이지 댓글. 새 댓글은 목록 맨 위에 바로 붙어요 */
export function CommentSection({
  trackId,
  initialComments,
  viewerId,
  now,
}: {
  trackId: string
  initialComments: Comment[]
  viewerId: string | null
  /** 서버에서 받은 현재 시각 ("3분 전" 계산용) */
  now: number
}) {
  const [comments, setComments] = useState(initialComments)
  const [body, setBody] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [posting, startPosting] = useTransition()
  const [deletingId, setDeletingId] = useState<string | null>(null)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    startPosting(async () => {
      const result = await addComment(trackId, body)
      if (!result.ok) return setError(result.error)
      setComments((list) => [result.comment, ...list])
      setBody("")
    })
  }

  async function remove(id: string) {
    if (!window.confirm("이 댓글을 지울까요?")) return
    setDeletingId(id)
    const result = await deleteComment(id)
    setDeletingId(null)
    if (result.ok) setComments((list) => list.filter((c) => c.id !== id))
    else setError(result.error)
  }

  return (
    <section className="flex flex-col gap-4" aria-labelledby="comments-title">
      <h2 id="comments-title" className="text-lg font-bold">
        댓글 <span className="text-muted-foreground tabular-nums">{comments.length}</span>
      </h2>

      {viewerId ? (
        <form onSubmit={submit} className="flex flex-col gap-2">
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={COMMENT_MAX_LENGTH}
            rows={3}
            placeholder="이 곡 어땠나요? 응원 한마디가 큰 힘이 돼요."
            aria-label="댓글 쓰기"
            className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          />
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground tabular-nums">
                {body.length}/{COMMENT_MAX_LENGTH}
              </span>
              <Button type="submit" size="sm" disabled={posting || body.trim().length === 0}>
                {posting && <Loader2 className="animate-spin" />}
                댓글 달기
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <Link
          href={`/login?next=/track/${trackId}`}
          className="rounded-lg border border-dashed px-4 py-4 text-center text-sm text-muted-foreground hover:text-foreground"
        >
          로그인하고 댓글 남기기
        </Link>
      )}

      {comments.length > 0 ? (
        <ul className="flex flex-col divide-y">
          {comments.map((c) => (
            <li key={c.id} className="flex gap-3 py-4">
              <Link href={`/artist/${c.author.handle}`} className="shrink-0">
                <Avatar className="size-8">
                  {c.author.avatarUrl && (
                    <AvatarImage src={c.author.avatarUrl} alt="" referrerPolicy="no-referrer" />
                  )}
                  <AvatarFallback className="text-xs">{c.author.name.slice(0, 1)}</AvatarFallback>
                </Avatar>
              </Link>
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline gap-2 text-sm">
                  <Link
                    href={`/artist/${c.author.handle}`}
                    className="truncate font-semibold hover:underline"
                  >
                    {c.author.name}
                  </Link>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {timeAgo(c.createdAt, now)}
                  </span>
                </p>
                <p className="mt-1 text-sm leading-relaxed break-words whitespace-pre-line">
                  {c.body}
                </p>
              </div>
              {c.author.id === viewerId && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="내 댓글 지우기"
                  disabled={deletingId === c.id}
                  onClick={() => remove(c.id)}
                  className="shrink-0 text-muted-foreground"
                >
                  {deletingId === c.id ? <Loader2 className="animate-spin" /> : <Trash2 />}
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-6 text-center text-sm text-muted-foreground">
          아직 댓글이 없어요. 첫 댓글을 남겨보세요!
        </p>
      )}
    </section>
  )
}
