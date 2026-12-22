# Lyric reading engine

```ts
import { detectReadingLang, lyricReadings } from "@/lib/lyrics/reading"

const language = detectReadingLang(lines)
const readings = await lyricReadings(lines, "hangul", abortController.signal)
```

`ReadingScript` is `"hangul" | "latin"`. Results retain input order and length;
an unchanged line is `null`. Any kana selects Japanese for the song. Without kana,
Hangul excludes English, and English requires a strict majority of textual lines
to have mostly Latin letters. Blank, numeric and symbol-only lines do not vote.
Kanji-only material is read only within a song containing kana.

The worker starts on the first applicable call. Japanese and CMU dictionaries load
independently, only when needed. English in `latin` mode yields `null`; English in
Japanese lines stays unchanged in that mode. Japanese uses IPADIC `pronunciation`
and Hepburn romanization with macrons for `ー` and volitional auxiliaries `う` / `よう`.
A small table handles common kanji-number/counter sound changes, including `一人`
and `二人`. Hangul particles attach to the preceding token; Latin case particles
are separated. Conjunctive particles, auxiliaries, dependent verbs and suffixes
stay attached in both scripts. Digits, punctuation, brackets,
emoji and existing whitespace are preserved.

No lyric text leaves the browser. Requests fetch versioned same-origin dictionary
files or application chunks, never lyrics. A failed load rejects the entire request;
the next call starts a fresh worker and can retry. Aborting one caller does not
cancel others; aborting the last terminates the worker immediately. Otherwise the
worker terminates 60 seconds after its last completed request. All worker-resident
dictionary objects and module caches are then released.

Pronunciations are approximate: IPADIC can misread names, ambiguous kanji and
counters outside the small table. `十分` is left to IPADIC because it is ambiguous.
CMU uses American English and cannot resolve heteronyms from context. The fixed
defaults are `live` → 리브, `wind` → 윈드, and `tears` → 티어즈. Korean cluster,
vowel and rhotic spellings use general rules plus a compact table of conventional
spellings. A manually reviewed 308-word corpus covers pronouns, auxiliaries,
contractions, love, time, body and movement vocabulary. Unknown English words
retain their original spelling. The loader checks gzip magic bytes and accepts
both compressed and already decompressed dictionary responses.

Run `pnpm dev` or `pnpm build` to copy the installed kuromoji gzip files to
`public/reading-dictionaries/kuromoji-1.0.4/`. Generated dictionaries are ignored by
Git. When upgrading kuromoji, update the pinned dependency, `assets.ts`, copy script
version guard and third-party notices together. The browser needs Web Workers,
Fetch and `DecompressionStream("gzip")`.

The tests use individual specification examples and original short sentences,
not song lyrics. See [third-party notices](../../../../THIRD_PARTY_LYRIC_READINGS.md)
for the complete package and dictionary licenses.
