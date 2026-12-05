-- 곡별 통계(루프 수, 좋아요, 최근 7일 반응)를 한 번에 계산하는 함수
-- 재생 기록(play_events)은 개인별 기록이라 직접 볼 수 없게 막아뒀고,
-- 이 함수는 숫자 합계만 돌려줘요.

create or replace function public.track_stats(p_track_ids uuid[])
returns table (
  track_id uuid,
  loops bigint,
  likes bigint,
  unique_listeners_7d bigint,
  completes_7d bigint,
  likes_7d bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    t.id,
    (select count(*) from public.play_events p
      where p.track_id = t.id and p.kind = 'start'),
    (select count(*) from public.likes l
      where l.track_id = t.id),
    (select count(distinct p.listener_key) from public.play_events p
      where p.track_id = t.id and p.created_at > now() - interval '7 days'),
    (select count(*) from public.play_events p
      where p.track_id = t.id and p.kind = 'complete'
        and p.created_at > now() - interval '7 days'),
    (select count(*) from public.likes l
      where l.track_id = t.id and l.created_at > now() - interval '7 days')
  from unnest(p_track_ids) as t(id)
  -- 숨김 처리된 곡의 통계는 내주지 않아요
  where exists (select 1 from public.tracks tr where tr.id = t.id and not tr.is_hidden);
$$;

revoke all on function public.track_stats(uuid[]) from public;
grant execute on function public.track_stats(uuid[]) to anon, authenticated;
