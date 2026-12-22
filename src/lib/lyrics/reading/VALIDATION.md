# Reading engine validation

Validated on 2026-12-22, Windows, Chrome/159.0.8154.113, Next.js 16.5.1 / Turbopack.

## Automated checks

- `pnpm lint`: passed.
- `pnpm typecheck`: passed.
- `pnpm test`: 125 tests passed, including 35 reading-engine tests.
- `pnpm build`: passed, including the dictionary copy step.
- Generated dictionary assets are ignored by Git; only the two requested dependencies were added.

## Browser checks

The committed application was built and opened in Orca's browser. Its initial
home screen made zero dictionary requests. A disposable copy of the same app was
also production-built with a temporary verification route importing the public
API. That route is absent from this PR. Merely importing the API created zero
workers and fetched zero dictionaries. Orca's browser confirmed mixed Japanese /
English readings, Latin mode, and bracket / digit / emoji preservation.

Timing and worker memory were measured in a clean headless Chrome profile over
localhost, with HTTP cache cleared before the first call and no network throttling.
The 40-line Japanese input repeats 20 original short sentences twice; the mixed
English sample was replaced with another Japanese sentence for this measurement.
The first call includes worker startup, dictionary fetch/decompression and tokenizer
initialization; the second reuses the same worker.

| Measurement | Result |
| --- | --- |
| First Japanese 40-line Hangul conversion | 704.5 ms |
| Second conversion, same worker | 6.1 ms |
| Japanese worker JS heap after forced GC | 36.6 MiB |
| Japanese worker ArrayBuffer / external-string storage after GC | 89.7 MiB |
| Japanese heap + backing storage after GC | 126.2 MiB |
| Immediately after first conversion, before GC, heap + backing storage | 170.7 MiB |
| Japanese + English worker heap + backing storage after GC | 140.3 MiB |
| Worker targets after 62 seconds of inactivity | 0 |
| Conversion after idle shutdown, cached HTTP files / fresh tokenizer | 579.0 ms |

Memory uses CDP `Runtime.getHeapUsage`, with `HeapProfiler.collectGarbage` for
retained-size readings. These are heap/storage subtotals, not whole-process RSS or
a measured peak. Real-network cold latency will depend on downloading the
17,791,956 bytes of compressed Japanese dictionary data.

The worker terminated approximately 60 seconds after the last completed request.
It restarted successfully on the next call. Aborting the final caller returned
`AbortError` and terminated its worker. Deliberately blocking dictionary URLs
rejected with `Failed to fetch`; the next call created a fresh worker and returned
`["카나"]`. All observed worker requests were same-origin GETs; there were no lyric
request bodies or query strings and no uncaught worker exceptions.

The dictionary response sent `Cache-Control: public, max-age=31536000, immutable`
on its versioned path. Existing security headers remained present.

## Original Japanese sentences

These are raw engine outputs, including imperfect readings. They are not song lyrics.

| Original sentence | Hangul | Latin |
| --- | --- | --- |
| 今日は小さな窓を開けます。 | 쿄오와 치이사나 마도오 아케마스。 | kyōwa chīsana madoo akemasu。 |
| 青い箱に手紙を入れた。 | 아오이 하코니 테가미오 이레타。 | aoi hakoni tegamio ireta。 |
| 猫が丸い椅子で眠る。 | 네코가 마루이 이스데 네무루。 | nekoga marui isude nemuru。 |
| 朝の風が頬をなでる。 | 아사노 카제가 호오오 나데루。 | asano kazega hōo naderu。 |
| 君の机に花を置いた。 | 키미노 츠쿠에니 하나오 오이타。 | kimino tsukueni hanao oita。 |
| 私は駅へ本を運びます。 | 와타시와 에키에 혼오 하코비마스。 | watashiwa ekie hono hakobimasu。 |
| 新しい靴で坂を歩く。 | 아타라시이 쿠츠데 사카오 아루쿠。 | atarashii kutsude sakao aruku。 |
| 白い雲を指で数える。 | 시로이 쿠모오 유비데 카조에루。 | shiroi kumoo yubide kazoeru。 |
| コーヒーをもう一杯ください。 | 코오히이오 모오 이치하이쿠다사이。 | kōhīo mō ichihaikudasai。 |
| ありがとう、また明日ね。 | 아리가토오、마타 아시타네。 | arigatō、mata ashitane。 |
| 切手を三枚買いました。 | 킷테오 삼마이 카이마시타。 | kitteo sanmai kaimashita。 |
| 電車が橋を渡っていく。 | 덴샤가 하시오 와탓테이쿠。 | denshaga hashio watatteiku。 |
| 散歩のあとで水を飲む。 | 삼포노 아토데 미즈오 노무。 | sanpono atode mizuo nomu。 |
| 今夜は星がよく見える。 | 콘야와 호시가 요쿠 미에루。 | kon'yawa hoshiga yoku mieru。 |
| 赤い傘はここにあります。 | 아카이 카사와 코코니 아리마스。 | akai kasawa kokoni arimasu。 |
| ゆっくり息を吸ってみた。 | 윳쿠리 이키오 슷테미타。 | yukkuri ikio suttemita。 |
| 写真の犬は元気です。 | 샤신노 이누와 겡키데스。 | shashinno inuwa genkidesu。 |
| パン屋の前で友達を待つ。 | 판야노 마에데 토모다치오 마츠。 | pan'yano maede tomodachio matsu。 |
| このページに名前を書こう。 | 코노 페에지니 나마에오 카코우。 | kono pējini namaeo kakou。 |
| 私は (love you) 42 🎵 | 와타시와 (러브 유) 42 🎵 | watashiwa (love you) 42 🎵 |

IPADIC misreads the compound counter `一杯` here as `イチハイ` (이치하이),
instead of the natural `イッパイ` (잇파이). It also retains the written vowel in
`書こう` (카코우 / kakou). Names, counters and ambiguous kanji need human judgment.

## Original English sentences

All 20 English lines returned `null` in Latin mode.

| Original sentence | Hangul |
| --- | --- |
| I love this tiny room. | 아이 러브 디스 타이니 룸. |
| You watch a sleepy cat. | 유 워치 어 슬리피 캣. |
| My heart can feel the rain. | 마이 하트 캔 필 더 레인. |
| The world looks bright today. | 더 월드 룩스 브라이트 터데이. |
| A strong girl opens the door. | 어 스트롱 걸 오펀즈 더 도어. |
| The baby has a blue hat. | 더 베이비 해즈 어 블루 햇. |
| I keep this card forever. | 아이 키프 디스 카드 포에버. |
| A small dream grows at night. | 어 스몰 드림 그로즈 앳 나이트. |
| I think the clock is slow. | 아이 싱크 더 클락 이즈 슬로. |
| This beautiful bird can sing. | 디스 뷰티풀 버드 캔 싱. |
| We change the color again. | 위 체인지 더 컬러 어겐. |
| I wish you a calm day. | 아이 위시 유 어 캄 데이. |
| Music fills the little shop. | 뮤직 필즈 더 리털 샵. |
| I'm running near the river. | 아임 러닝 니어 더 리버. |
| Please don't move the box. | 플리즈 돈트 무브 더 박스. |
| We're gonna watch the stars. | 위어 거너 워치 더 스타즈. |
| I wanna paint a green moon. | 아이 워너 페인트 어 그린 문. |
| You gotta bring a warm coat. | 유 가터 브링 어 웜 코트. |
| 'Cause I ain't tired yet. | 커즈 아이 에인트 타이어드 옛. |
| Keep runnin' (Zzyqxblorp) 123 🎵 | 키프 러닝 (Zzyqxblorp) 123 🎵 |

The American CMU vowels and simple syllabification still produce awkward forms:
`today` → 터데이, `opens` → 오펀즈, `little` → 리털, `clock` → 클락.
Unknown `Zzyqxblorp` stays unchanged. Contextual heteronym selection and polished
dictionary-wide Korean loanword spelling are not provided by this engine.
