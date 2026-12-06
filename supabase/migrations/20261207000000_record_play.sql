-- 재생 기록 함수와 루프 수 기준 변경
-- 로그인한 사람의 재생만 기록해요. 브라우저에서 play_events 테이블에 직접 쓸 수는 없고,
-- 이 함수가 아래 조건을 확인한 뒤에만 기록해요.
--   - 로그인한 사용자 (비로그인 재생은 조용히 무시)
--   - 숨김이 아닌 곡, 본인 곡이 아닌 곡 (셀프 재생으로 순위 올리기 방지)
--   - 같은 사람·같은 곡·같은 종류는 하루 1번 (테이블의 unique 규칙)
--   - 30초 듣기/끝까지 듣기는 실제로 그만큼 시간이 지났을 때만

create or replace function public.record_play(p_track_id uuid, p_kind public.play_kind)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_duration integer;
  v_min_seconds double precision;
begin
  if v_user is null then
    return;
  end if;

  select t.duration_sec into v_duration
  from public.tracks t
  where t.id = p_track_id and not t.is_hidden and t.artist_id <> v_user;
  if v_duration is null then
    return;
  end if;

  if p_kind <> 'start' then
    -- 재생 시작 후 실제로 흐른 시간 확인 (빨리감기·조작 여유로 80%만 요구)
    v_min_seconds := case p_kind
      when 'listen30' then least(30, v_duration) * 0.8
      else v_duration * 0.8
    end;
    if not exists (
      select 1 from public.play_events p
      where p.track_id = p_track_id
        and p.listener_key = v_user::text
        and p.kind = 'start'
        and p.created_at > now() - interval '1 day'
        and p.created_at <= now() - make_interval(secs => v_min_seconds)
    ) then
      return;
    end if;
  end if;

  insert into public.play_events (track_id, listener_key, kind)
  values (p_track_id, v_user::text, p_kind)
  on conflict do nothing;
end;
$$;

revoke all on function public.record_play(uuid, public.play_kind) from public;
-- Supabase는 새 함수를 비로그인(anon)에게도 기본으로 열어줘서 따로 막아요
revoke all on function public.record_play(uuid, public.play_kind) from anon;
grant execute on function public.record_play(uuid, public.play_kind) to authenticated;

-- 루프 수와 고유 청취자는 '30초 이상 들은 재생'으로 세요 (바로 넘긴 재생은 빼요)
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
      where p.track_id = t.id and p.kind = 'listen30'),
    (select count(*) from public.likes l
      where l.track_id = t.id),
    (select count(distinct p.listener_key) from public.play_events p
      where p.track_id = t.id and p.kind = 'listen30'
        and p.created_at > now() - interval '7 days'),
    (select count(*) from public.play_events p
      where p.track_id = t.id and p.kind = 'complete'
        and p.created_at > now() - interval '7 days'),
    (select count(*) from public.likes l
      where l.track_id = t.id and l.created_at > now() - interval '7 days')
  from unnest(p_track_ids) as t(id)
  where exists (select 1 from public.tracks tr where tr.id = t.id and not tr.is_hidden);
$$;
