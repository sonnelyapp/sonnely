-- 보관함: 내가 최근에 들은 곡
-- 재생 기록(play_events)은 남이 볼 수 없게 막혀 있어서, 로그인한 사람 자신의 기록만
-- 돌려주는 함수를 따로 둬요. 곡마다 가장 최근에 재생을 시작한 시각 순서예요.
-- (본인 곡과 비로그인 재생은 원래 기록되지 않아요)

create index if not exists play_events_listener_idx
  on public.play_events (listener_key, created_at desc);

create or replace function public.my_recent_plays(p_limit integer default 50)
returns table (track_id uuid, played_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.track_id, max(p.created_at) as played_at
  from public.play_events p
  where p.listener_key = auth.uid()::text
    and p.kind = 'start'
  group by p.track_id
  order by played_at desc
  limit least(greatest(p_limit, 1), 100);
$$;

revoke all on function public.my_recent_plays(integer) from public;
revoke all on function public.my_recent_plays(integer) from anon;
grant execute on function public.my_recent_plays(integer) to authenticated;
