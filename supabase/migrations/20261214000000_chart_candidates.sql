-- 차트 규칙
--   랭크   : 기간 상관없이 전체 인기순 (30초 이상 들은 횟수 + 좋아요 × 3)
--   최신곡 : 최근 30일 안에 나온 곡 중 인기순
--   급상승 : 최근 48시간 반응이 그 전 7일 평균보다 빠르게 늘어난 곡 (올린 날짜 상관없음)
-- 최근 30일 곡은 앱이 직접 불러오고, 이 함수는 그보다 오래된 곡 중
-- 랭크·급상승에 들 만한 곡과 급상승 점수를 알려 줘요.
-- Supabase 대시보드 > SQL Editor에 붙여넣고 실행하면 돼요.

-- 최근 반응만 훑을 수 있게 시간 순 색인을 만들어 둬요
create index if not exists play_events_created_idx on public.play_events (created_at desc);
create index if not exists likes_created_idx on public.likes (created_at desc);

create or replace function public.chart_candidates(p_limit int default 300)
returns table (track_id uuid, rising_score double precision)
language sql
stable
security definer
set search_path = ''
as $$
  with
  -- 전체 인기 점수: 30초 이상 들은 횟수 + 좋아요 × 3 (앱의 popularityScore와 같아요)
  popular as (
    select x.tid, sum(x.score) as score
    from (
      select p.track_id as tid, count(*) as score
      from public.play_events p
      where p.kind = 'listen30'
      group by p.track_id
      union all
      select l.track_id, count(*) * 3
      from public.likes l
      group by l.track_id
    ) x
    group by x.tid
  ),
  -- 반응 점수(고유 청취자 + 완주 × 2 + 좋아요 × 3)를 최근 48시간과 그 전 7일로 나눠 세요
  recent as (
    select x.tid, sum(x.now48) as now48, sum(x.before7d) as before7d
    from (
      select
        p.track_id as tid,
        count(distinct p.listener_key) filter (where p.kind = 'listen30' and p.created_at > now() - interval '48 hours')
          + count(*) filter (where p.kind = 'complete' and p.created_at > now() - interval '48 hours') * 2 as now48,
        count(distinct p.listener_key) filter (where p.kind = 'listen30' and p.created_at <= now() - interval '48 hours')
          + count(*) filter (where p.kind = 'complete' and p.created_at <= now() - interval '48 hours') * 2 as before7d
      from public.play_events p
      where p.created_at > now() - interval '9 days'
        and p.kind in ('listen30', 'complete')
      group by p.track_id
      union all
      select
        l.track_id,
        count(*) filter (where l.created_at > now() - interval '48 hours') * 3,
        count(*) filter (where l.created_at <= now() - interval '48 hours') * 3
      from public.likes l
      where l.created_at > now() - interval '9 days'
      group by l.track_id
    ) x
    group by x.tid
  ),
  -- 급상승 점수 = 최근 48시간 반응 − 그 전 7일의 48시간 평균. 0보다 커야 "오르는 중"
  rising as (
    select r.tid, (r.now48 - r.before7d * 2.0 / 7)::double precision as score
    from recent r
    where r.now48 > 0
  ),
  visible as (
    select t.id from public.tracks t where not t.is_hidden
  ),
  picked as (
    (select pop.tid from popular pop join visible v on v.id = pop.tid
      order by pop.score desc
      limit least(greatest(coalesce(p_limit, 300), 1), 1000))
    union
    (select ri.tid from rising ri join visible v on v.id = ri.tid
      where ri.score > 0
      order by ri.score desc
      limit least(greatest(coalesce(p_limit, 300), 1), 1000))
  )
  select pk.tid, coalesce(ri.score, 0)
  from picked pk
  left join rising ri on ri.tid = pk.tid;
$$;

revoke all on function public.chart_candidates(int) from public;
grant execute on function public.chart_candidates(int) to anon, authenticated;
