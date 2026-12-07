-- 곡 가사
-- 아티스트가 곡 관리 화면에서 가사를 넣고, 줄마다 시간을 맞출 수 있어요.
-- 시간을 맞춘 가사는 줄 앞에 [분:초.백분의1초] 가 붙어서 저장돼요. 예) [01:23.45]끝나면 다시
-- Supabase 대시보드 > SQL Editor에 붙여넣고 실행하면 돼요.

alter table public.tracks
  add column if not exists lyrics text check (char_length(lyrics) <= 8000);

-- 본인 곡의 가사만 고칠 수 있어요 (본인 곡만 고칠 수 있는 정책은 이미 있어요)
grant update (lyrics) on public.tracks to authenticated;
