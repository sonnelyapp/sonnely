# Reading engine validation

Pronunciation revision validated on 2026-12-22 with Next.js 16.5.1 / Turbopack on Windows.

## Checks and scope

- `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` passed.
- 488 tests passed, including 398 tests inside the reading directory.
- All follow-up repository edits are inside `src/lib/lyrics/reading/`.
- Public function names and types, worker lifetime/cancellation/retry, license notices,
  dependencies, dictionary copying and caching remain unchanged.
- All sentences below were written for this task. No song lyrics or external pronunciation API were used.

## Production browser verification

A disposable copy of the production-built app exposes the public API through a
temporary verification route. That route is absent from this PR. Orca's browser
ran all 308 selected words and all 20 new Japanese sentences through the real worker.
Every selected English result matched its manually reviewed reference. All English
Latin-mode results were `null`. The API was unused on initial load and no dictionary
request had occurred before the first call.

Both the normal gzip dictionary response and a local proxy returning decompressed
bytes from the same `.dat.gz` paths produced identical results for all 20 Japanese
sentences and 308 English words. The normal `base.dat.gz` response began with
`1f 8b` (3,956,825 bytes); the decompressed response began
with `00 00` (8,388,608 bytes). Only gzip magic bytes
trigger decompression. Unit tests also cover HTTP errors, truncated gzip data,
retrying a failed initialization and already decoded bytes with gzip response headers.

| Local 40-line Japanese conversion | First call | Same worker, second call |
| --- | --- | --- |
| Gzip responses | 665.7 ms | 34.9 ms |
| Decompressed responses through a local proxy | 1125.2 ms | 5.8 ms |

The 40 lines repeat the 20 original sentences below twice. These single local runs
include browser scheduling and are not real-network download estimates.

## Requested Japanese corrections

| Original | Hangul | Latin |
| --- | --- | --- |
| 一人 | 히토리 | hitori |
| 二人 | 후타리 | futari |
| 一人で | 히토리데 | hitori de |
| 二人の | 후타리노 | futari no |
| 一人ぼっち | 히토리봇치 | hitoribotchi |
| 一杯 | 잇파이 | ippai |
| 六本 | 롭폰 | roppon |
| 八百 | 핫퍄쿠 | happyaku |
| 三百 | 삼뱌쿠 | sanbyaku |
| 一回 | 익카이 | ikkai |
| 歩こう | 아루코오 | arukō |
| でしょう | 데쇼오 | deshō |
| いよう | 이요오 | iyō |
| 走り出そう | 하시리다소오 | hashiridasō |
| 思う | 오모우 | omou |
| 私は駅へ本を運びます | 와타시와 에키에 혼오 하코비마스 | watashi wa eki e hon o hakobimasu |

The small counter table covers common changes with 一, 三, 六, 八, 十, 百 and 千
before 杯, 本, 回, 匹, 歳, 分, 百 and 千. Person counts handle 一人 and 二人,
including particles and 一人ぼっち; larger counts such as 十一人 stay regular.
Whole words such as 一人称 are left to IPADIC. 十分 is left unchanged because its
reading depends on context. Compound numbers such as 三百本 retain preceding sound
changes. 二十歳 is also handled as はたち.

The requested Hangul forms 익카이 and 롭폰 are localized counter exceptions; the
general っ rule still uses ㅅ. Volitional auxiliary う/よう lengthens the preceding
sound, while verb-final う in 思う stays `u`. Latin case particles are separated;
conjunctive て/で/ば and auxiliaries stay attached. A narrow count + で correction
handles IPADIC labeling it as a copula. For example, 読んでいれば着いた is
`yondeireba tsuita`.

## Requested English corrections

| Word | Hangul |
| --- | --- |
| around | 어라운드 |
| moonlight | 문라이트 |
| people | 피플 |
| little | 리틀 |
| trouble | 트러블 |
| able | 에이블 |
| candle | 캔들 |
| simple | 심플 |
| let's | 렛츠 |
| today | 투데이 |
| tonight | 투나이트 |
| together | 투게더 |
| tomorrow | 투모로우 |
| and | 앤드 |
| on | 온 |
| for | 포 |
| your | 유어 |
| you're | 유어 |
| yeah | 예 |
| she | 쉬 |
| what | 왓 |
| about | 어바웃 |
| without | 위다웃 |
| out | 아웃 |
| could've | 쿠드브 |
| goodbye | 굿바이 |
| diamonds | 다이아몬즈 |
| opens | 오픈즈 |

General rules now handle linking rhotic vowels, occupied codas before L, syllabic
final -le, reduced -en and negative contractions, final TS/AWT/IYP, to- prefixes,
SH + IY, W clusters, AW + ER and final NDZ. Conventional spellings and selected
heteronym defaults use a compact exception table. Unknown words remain unchanged.

## Twenty new original Japanese sentences

| Original | Hangul | Latin |
| --- | --- | --- |
| 一人で小さな橋を渡ろう。 | 히토리데 치이사나 하시오 와타로오。 | hitori de chīsana hashi o watarō。 |
| 二人の机に花を置いた。 | 후타리노 츠쿠에니 하나오 오이타。 | futari no tsukue ni hana o oita。 |
| 一人ぼっちの猫が窓を見ている。 | 히토리봇치노 네코가 마도오 미테이루。 | hitoribotchi no neko ga mado o miteiru。 |
| 冷たい水を一杯ください。 | 츠메타이 미즈오 잇파이 쿠다사이。 | tsumetai mizu o ippai kudasai。 |
| 鉛筆を六本持ってきた。 | 엠피츠오 롭폼 못테키타。 | enpitsu o roppon mottekita。 |
| 箱は八百あります。 | 하코와 핫퍄쿠 아리마스。 | hako wa happyaku arimasu。 |
| 三百枚の紙を静かに並べた。 | 삼뱌쿠마이노 카미오 시즈카니 나라베타。 | sanbyakumai no kami o shizuka ni narabeta。 |
| ベルを一回鳴らしてみよう。 | 베루오 익카이 나라시테미요오。 | beru o ikkai narashitemiyō。 |
| 庭で三匹の犬が走っています。 | 니와데 삼비키노 이누가 하싯테이마스。 | niwa de sanbiki no inu ga hashitteimasu。 |
| 六歳の弟は本が好きです。 | 로쿠사이노 오토오토와 홍가 스키데스。 | rokusai no otōto wa hon ga sukidesu。 |
| 八歳の姉は星を描きます。 | 핫사이노 아네와 호시오 에가키마스。 | hassai no ane wa hoshi o egakimasu。 |
| 一分だけ目を閉じよう。 | 잇푼다케 메오 토지요오。 | ippun dake me o tojiyō。 |
| 千本の木が風に揺れている。 | 셈본노 키가 카제니 유레테이루。 | senbon no ki ga kaze ni yureteiru。 |
| 三千の灯りを見上げた。 | 산젠노 아카리오 미아게타。 | sanzen no akari o miageta。 |
| 百杯の水を運びます。 | 햣파이노 미즈오 하코비마스。 | hyappai no mizu o hakobimasu。 |
| ここで二人でいよう。 | 코코데 후타리데 이요오。 | koko de futari de iyō。 |
| 明日は晴れるでしょう。 | 아시타와 하레루데쇼오。 | ashita wa harerudeshō。 |
| 新しい道へ歩こう。 | 아타라시이 미치에 아루코오。 | atarashii michi e arukō。 |
| 合図を聞いて走り出そう。 | 아이즈오 키이테 하시리다소오。 | aizu o kiite hashiridasō。 |
| 私は駅へ本を運びますが、君を思う。 | 와타시와 에키에 혼오 하코비마스가、키미오 오모우。 | watashi wa eki e hon o hakobimasuga、kimi o omou。 |

The ん assimilation rule intentionally crosses word groups: standalone 六本 is
롭폰, but 六本持ってきた contains 롭폼 because the next sound begins with ま-row M.
Likewise 本が is 홍가 under the existing ん + が rule.

## Manually reviewed English vocabulary (308 words)

The words were selected directly from pronouns, be-verbs, auxiliaries, contractions,
love, night, time, body and movement vocabulary. All outputs were printed and read;
reference spellings were written by hand rather than generated from the converter.
The test fixtures preserve those independent references. Each row below is also
the actual production-worker output. All 308 returned `null` in Latin mode.

| Word | Hangul |
| --- | --- |
| I | 아이 |
| you | 유 |
| he | 히 |
| she | 쉬 |
| it | 잇 |
| we | 위 |
| they | 데이 |
| me | 미 |
| him | 힘 |
| her | 허 |
| us | 어스 |
| them | 뎀 |
| my | 마이 |
| your | 유어 |
| his | 히즈 |
| our | 아워 |
| their | 데어 |
| mine | 마인 |
| yours | 유어즈 |
| ours | 아워즈 |
| theirs | 데어즈 |
| myself | 마이셀프 |
| yourself | 유어셀프 |
| himself | 힘셀프 |
| herself | 허셀프 |
| ourselves | 아워셀브즈 |
| themselves | 뎀셀브즈 |
| this | 디스 |
| that | 댓 |
| these | 디즈 |
| those | 도즈 |
| someone | 섬원 |
| somebody | 섬바디 |
| anyone | 애니원 |
| anybody | 애니바디 |
| everyone | 에브리원 |
| everybody | 에브리바디 |
| nobody | 노바디 |
| nothing | 너싱 |
| something | 섬싱 |
| everything | 에브리싱 |
| am | 앰 |
| is | 이즈 |
| are | 아 |
| was | 워즈 |
| were | 워 |
| be | 비 |
| been | 빈 |
| being | 비잉 |
| do | 두 |
| does | 더즈 |
| did | 디드 |
| done | 던 |
| doing | 두잉 |
| have | 해브 |
| has | 해즈 |
| had | 해드 |
| having | 해빙 |
| can | 캔 |
| could | 쿠드 |
| will | 윌 |
| would | 우드 |
| shall | 셸 |
| should | 슈드 |
| may | 메이 |
| might | 마이트 |
| must | 머스트 |
| need | 니드 |
| let | 렛 |
| let's | 렛츠 |
| I'm | 아임 |
| you're | 유어 |
| he's | 히즈 |
| she's | 쉬즈 |
| it's | 잇츠 |
| we're | 위어 |
| they're | 데어 |
| I've | 아이브 |
| you've | 유브 |
| we've | 위브 |
| they've | 데이브 |
| I'll | 아일 |
| you'll | 율 |
| he'll | 힐 |
| she'll | 쉴 |
| we'll | 윌 |
| they'll | 데일 |
| I'd | 아이드 |
| you'd | 유드 |
| he'd | 히드 |
| she'd | 쉬드 |
| we'd | 위드 |
| they'd | 데이드 |
| isn't | 이즌트 |
| aren't | 아른트 |
| wasn't | 워즌트 |
| weren't | 워른트 |
| don't | 돈트 |
| doesn't | 더즌트 |
| didn't | 디든트 |
| haven't | 해븐트 |
| hasn't | 해즌트 |
| hadn't | 해든트 |
| can't | 캔트 |
| couldn't | 쿠든트 |
| won't | 원트 |
| wouldn't | 우든트 |
| shouldn't | 슈든트 |
| mustn't | 머슨트 |
| ain't | 에인트 |
| could've | 쿠드브 |
| would've | 우드브 |
| should've | 슈드브 |
| gonna | 거너 |
| wanna | 워너 |
| gotta | 가터 |
| 'cause | 커즈 |
| runnin' | 러닝 |
| love | 러브 |
| heart | 하트 |
| world | 월드 |
| strong | 스트롱 |
| girl | 걸 |
| boy | 보이 |
| baby | 베이비 |
| forever | 포에버 |
| dream | 드림 |
| think | 싱크 |
| beautiful | 뷰티풀 |
| change | 체인지 |
| wish | 위시 |
| music | 뮤직 |
| watch | 워치 |
| running | 러닝 |
| around | 어라운드 |
| moonlight | 문라이트 |
| people | 피플 |
| little | 리틀 |
| trouble | 트러블 |
| able | 에이블 |
| candle | 캔들 |
| simple | 심플 |
| today | 투데이 |
| tonight | 투나이트 |
| together | 투게더 |
| tomorrow | 투모로우 |
| and | 앤드 |
| on | 온 |
| for | 포 |
| yeah | 예 |
| what | 왓 |
| about | 어바웃 |
| without | 위다웃 |
| out | 아웃 |
| goodbye | 굿바이 |
| diamonds | 다이아몬즈 |
| opens | 오픈즈 |
| night | 나이트 |
| day | 데이 |
| morning | 모닝 |
| evening | 이브닝 |
| midnight | 미드나이트 |
| time | 타임 |
| clock | 클록 |
| moment | 모먼트 |
| minute | 미닛 |
| hour | 아워 |
| second | 세컨드 |
| yesterday | 예스터데이 |
| always | 올웨이즈 |
| never | 네버 |
| again | 어겐 |
| soon | 순 |
| now | 나우 |
| then | 덴 |
| when | 웬 |
| where | 웨어 |
| why | 와이 |
| how | 하우 |
| here | 히어 |
| there | 데어 |
| away | 어웨이 |
| back | 백 |
| home | 홈 |
| inside | 인사이드 |
| outside | 아웃사이드 |
| in | 인 |
| at | 앳 |
| to | 투 |
| from | 프롬 |
| with | 위드 |
| of | 오브 |
| over | 오버 |
| under | 언더 |
| before | 비포 |
| after | 애프터 |
| between | 비트윈 |
| through | 스루 |
| into | 인투 |
| stay | 스테이 |
| go | 고 |
| come | 컴 |
| leave | 리브 |
| walk | 워크 |
| run | 런 |
| move | 무브 |
| dance | 댄스 |
| sing | 싱 |
| song | 송 |
| say | 세이 |
| tell | 텔 |
| talk | 토크 |
| speak | 스피크 |
| hear | 히어 |
| listen | 리슨 |
| see | 시 |
| look | 룩 |
| feel | 필 |
| touch | 터치 |
| hold | 홀드 |
| take | 테이크 |
| give | 기브 |
| bring | 브링 |
| keep | 킵 |
| make | 메이크 |
| find | 파인드 |
| know | 노 |
| remember | 리멤버 |
| forget | 포겟 |
| believe | 빌리브 |
| hope | 호프 |
| want | 원트 |
| wait | 웨이트 |
| try | 트라이 |
| fly | 플라이 |
| fall | 폴 |
| rise | 라이즈 |
| turn | 턴 |
| stop | 스톱 |
| start | 스타트 |
| begin | 비긴 |
| end | 엔드 |
| live | 리브 |
| life | 라이프 |
| die | 다이 |
| sleep | 슬립 |
| wake | 웨이크 |
| smile | 스마일 |
| cry | 크라이 |
| tears | 티어즈 |
| eyes | 아이즈 |
| hands | 핸즈 |
| face | 페이스 |
| lips | 립스 |
| body | 바디 |
| soul | 소울 |
| mind | 마인드 |
| voice | 보이스 |
| breath | 브레스 |
| breathe | 브리드 |
| kiss | 키스 |
| arms | 암즈 |
| head | 헤드 |
| skin | 스킨 |
| bones | 본즈 |
| blood | 블러드 |
| fire | 파이어 |
| water | 워터 |
| rain | 레인 |
| snow | 스노 |
| wind | 윈드 |
| sun | 선 |
| moon | 문 |
| stars | 스타즈 |
| sky | 스카이 |
| light | 라이트 |
| dark | 다크 |
| shadow | 섀도 |
| warm | 웜 |
| cold | 콜드 |
| happy | 해피 |
| sad | 새드 |
| lonely | 론리 |
| alone | 얼론 |
| free | 프리 |
| wild | 와일드 |
| young | 영 |
| old | 올드 |
| true | 트루 |
| real | 리얼 |
| right | 라이트 |
| wrong | 롱 |
| good | 굿 |
| bad | 배드 |
| better | 베터 |
| best | 베스트 |
| last | 래스트 |
| first | 퍼스트 |
| one | 원 |
| two | 투 |
| three | 스리 |
| all | 올 |
| only | 온리 |
| still | 스틸 |
| even | 이븐 |
| just | 저스트 |
| please | 플리즈 |
| hello | 헬로 |

## Remaining limitations

The engine cannot choose heteronyms by context. Its fixed common defaults are
live → 리브, wind → 윈드 and tears → 티어즈. These original examples expose the
remaining errors rather than hiding them:

| Original sentence | Actual output | Contextually intended word reading |
| --- | --- | --- |
| The live show starts. | 더 리브 쇼 스타츠. | live → 라이브 |
| I wind the clock. | 아이 윈드 더 클록. | wind → 와인드 |
| She tears the paper. | 쉬 티어즈 더 페이퍼. | tears → 테어즈 |

IPADIC can still misread names, ambiguous kanji and counters outside the table.
Korean spellings remain pronunciation approximations rather than a complete
official loanword spelling dictionary.
