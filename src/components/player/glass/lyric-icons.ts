import type { Phrase } from "@/lib/lyrics/phrases"
import { LYRIC_ICONS, type LyricIcon } from "./lyric-icon-paths"

type IconName = keyof typeof LYRIC_ICONS

/** Words of one meaning only. Words that depend on what stands next to them are in the rules below */
const WORDS: Record<IconName, [ko: string, en: string]> = {
  heart: ["사랑 심장 마음 하트 러브", "love loves loved loving lovin lover lovers lovely lovey beloved luv heart hearts heartbeat"],
  "heart-break": ["이별 상처 실연", "heartbreak heartbroken breakup"],
  fire: ["불 불꽃 불길", "fire fires flame flames burn burning burnin"],
  campfire: ["모닥불", "campfire"],
  "moon-stars": ["밤 달 달빛 달밤 보름달 밤하늘 오늘밤", "night nights moon moonlight tonight midnight"],
  sun: ["태양 햇살 햇빛 아침 여름", "sun sunshine sunlight morning summer"],
  "sun-horizon": ["노을 석양 새벽", "sunset sunrise dawn"],
  star: ["별 별빛", "star stars starlight"],
  sparkle: ["빛 반짝반짝", "light lights shine shines shining sparkle sparkling glitter glow glowing"],
  cloud: ["구름 먹구름", "cloud clouds"],
  "cloud-rain": ["비 빗속 빗물 빗소리 빗방울 소나기 장마", "rain raining rainy storm"],
  umbrella: ["우산", "umbrella"],
  lightning: ["번개 천둥", "lightning thunder electric"],
  snowflake: ["겨울 눈꽃 첫눈 눈송이 눈사람 눈보라", "snow snowing winter cold frozen ice freeze freezing"],
  wind: ["바람 봄바람 밤바람 바닷바람", "wind winds breeze"],
  waves: ["파도 바다 바닷가 물결", "ocean sea waves swim swimming"],
  "tree-palm": ["해변 야자수", "beach paradise"],
  island: ["섬", "island"],
  drop: ["눈물", "tears teardrop teardrops cry crying cried"],
  "flower-tulip": ["꽃 꽃잎 벚꽃 장미 봄 봄날", "flower flowers bloom spring rose roses"],
  tree: ["나무 숲", "tree trees forest"],
  leaf: ["낙엽 단풍 가을", "leaf autumn"],
  butterfly: ["나비", "butterfly butterflies"],
  bird: ["새들 새처럼 파랑새 철새 날개", "bird birds wings fly flying"],
  cat: ["고양이", "cat cats"],
  dog: ["강아지", "dog dogs puppy"],
  fish: ["물고기", "fish"],
  phone: ["전화 전화기 전화벨", "phone telephone calling"],
  "chat-circle": ["문자 메시지 답장", "text texting message messages dm"],
  envelope: ["편지", "letter letters"],
  eye: ["눈빛 눈동자 시선", "eye eyes"],
  "eye-closed": ["잠 꿈 꿈속", "dream dreams dreaming sleep asleep sleeping"],
  hand: ["손 손끝 손길 두손 손바닥", "hand hands touch"],
  "hands-praying": ["기도", "pray praying prayer prayers"],
  "hands-clapping": ["박수", "clap"],
  "hand-fist": ["주먹 싸움", "fight fighting fighter"],
  footprints: ["발자국 걸음 발걸음", "walk walking steps footsteps"],
  "users-three": ["친구", "friend friends everybody"],
  user: ["혼자 나홀로 외톨이", "alone lonely"],
  smiley: ["웃음 미소", "smile smiles smiling happy laugh laughing"],
  "smiley-sad": ["슬픔 외로움", "sad sadness"],
  masks: ["거짓말 거짓 가면", "lies liar fake pretend"],
  crown: ["왕관 여왕 왕자 공주", "king queen crown princess"],
  diamond: ["보석 다이아몬드 다이아", "diamond diamonds jewel jewels"],
  gift: ["선물", "gift gifts"],
  house: ["집 우리집", "home house"],
  door: ["문 문앞", "door doors"],
  bed: ["침대 이불 베개", "bed bedroom pillow"],
  car: ["자동차 운전 드라이브", "car cars drive driving ride riding"],
  taxi: ["택시", "taxi cab"],
  bus: ["버스", "bus"],
  train: ["기차 열차 지하철", "train trains subway"],
  bicycle: ["자전거", "bicycle bike"],
  motorcycle: ["오토바이", "motorcycle"],
  "airplane-tilt": ["비행기", "plane airplane"],
  boat: ["돛단배", "boat ship sail sailing"],
  "globe-hemisphere-east": ["세상 지구 세계", "world earth"],
  planet: ["우주 은하수 은하 행성", "universe galaxy space planet planets"],
  rocket: ["로켓", "rocket"],
  clock: ["시간 시계", "clock hours minutes"],
  infinity: ["영원 영원히 끝없이", "forever eternity endless infinite infinity"],
  "calendar-blank": ["내일 어제", "tomorrow yesterday"],
  camera: ["사진 카메라", "picture pictures photo photos camera"],
  "film-slate": ["영화 드라마", "movie movies"],
  palette: ["그림 물감", "paint painting"],
  "music-notes": ["노래 음악 멜로디 콧노래", "song songs music melody sing singing"],
  guitar: ["기타", "guitar"],
  "piano-keys": ["피아노", "piano"],
  microphone: ["목소리 마이크", "voice mic microphone"],
  headphones: ["이어폰 헤드폰", "headphones"],
  radio: ["라디오", "radio"],
  television: ["티비 텔레비전", "tv television"],
  "book-open": ["이야기 책 동화 소설 일기", "story stories book"],
  "graduation-cap": ["학교 졸업 교복", "school"],
  "map-trifold": ["지도", "map"],
  key: ["열쇠", "key keys"],
  lock: ["비밀 자물쇠", "secret secrets lock locked"],
  coins: ["돈 동전", "money cash rich"],
  coffee: ["커피", "coffee"],
  wine: ["와인 술 술잔", "wine drink drinking drunk"],
  "beer-stein": ["맥주", "beer"],
  cookie: ["쿠키", "cookie cookies"],
  cake: ["케이크 생일", "cake birthday"],
  cherries: ["체리", "cherry cherries"],
  "ice-cream": ["아이스크림", "ice-cream"],
  skull: ["죽음 해골", "die dying dead death"],
  ghost: ["유령 귀신", "ghost ghosts haunted"],
  ear: ["귓가 귓속말", "hear listen listening"],
  sword: ["칼 칼날", "knife sword"],
  bell: ["종소리", "bell bells ringing"],
  alarm: ["알람", "alarm"],
  buildings: ["도시 빌딩 아파트 밤거리 길거리", "city street streets town downtown"],
  mountains: ["산", "mountain mountains"],
  "shooting-star": ["별똥별 유성 소원", "wishes"],
  rainbow: ["무지개", "rainbow"],
  "person-simple-run": ["달려 뛰어", "run running runnin"],
  balloon: ["풍선", "balloon balloons"],
  confetti: ["축제 파티", "party celebrate"],
  "disco-ball": ["춤 디스코 클럽", "dance dancing dancin dancer disco club"],
  sunglasses: ["선글라스", "sunglasses"],
  eyeglasses: ["안경", "glasses"],
  sneaker: ["신발 운동화", "shoes sneakers"],
  dress: ["드레스", "dress"],
  bandaids: ["흉터 아픔 반창고", "pain hurt hurts scar scars"],
  magnet: ["자석", "magnet"],
  "game-controller": ["게임", "game games"],
  clover: ["행운", "luck lucky"],
  "dice-five": ["주사위", "dice"],
  "puzzle-piece": ["퍼즐 조각", "puzzle pieces"],
  trophy: ["트로피", "trophy champion champions winner"],
  bomb: ["폭탄", "bomb"],
  "hand-waving": ["안녕", "hello hi goodbye bye"],
  peace: ["평화", "peace"],
  "magic-wand": ["마법", "magic spell"],
  lightbulb: ["불빛 전등 가로등", "lamp"],
  path: ["길 골목 골목길", "road roads"],
  robot: ["로봇", "robot"],
}

/** What can follow a Korean noun without changing it, so "달이" and "별빛처럼" still match */
const PARTICLES =
  "들?(?:은|는|이|가|을|를|에|엔|의|도|만|로|으로|와|과|랑|이랑|아|야|에서|에선|까지|부터|처럼|같이|보다|마저|조차|속|속에|속에서|속을|위|위로|위에|위에서|아래|아래서|아래로|인|이야|이고|이란|이라|에게|한테|이라도|라도|이나|나)?"

/** Beginnings of Korean verbs and adjectives. Any ending can follow */
const VERBS: [icon: IconName, beginning: RegExp][] = [
  ["heart", /^(사랑(?!니|방|채)|두근|설레|설렘|설렌)/],
  ["heart-break", /^(헤어지|헤어져|헤어진|헤어졌)/],
  ["fire", /^불타/],
  ["sparkle", /^(반짝|빛나|빛났|빛난|눈부시|눈부셔|눈부신)/],
  ["snowflake", /^얼어붙/],
  ["flower-tulip", /^꽃(피|핀|폈)/],
  ["bird", /^(날아(가|간|갈|올|오|와|다|$)|훨훨)/],
  ["drop", /^(울어|울고|울던|울지|울었|울다|울며|울컥|우는)/],
  ["smiley", /^(웃어|웃는|웃고|웃던|웃지|웃을|웃었|웃으|웃자|행복)/],
  ["smiley-sad", /^(슬프|슬퍼|슬픈|슬펐)/],
  ["user", /^(외로워|외로운|외롭|외로웠)/],
  ["bandaids", /^(아프(?!리카|간)|아파(?!트)|아픈|아팠)/],
  ["eye-closed", /^(꿈꾸|꿈꿔|꿈꾼|꿈꿨|꿈꿀|잠들|잠든|잠드)/],
  ["disco-ball", /^춤(추|춰|출|춘|췄)/],
  ["music-notes", /^노래(하|해|할|한|했)/],
  ["phone", /^전화(하|해|할|한|했|걸)/],
  ["hands-praying", /^기도(하|해|할|한|했)/],
  ["person-simple-run", /^(달려|달릴|뛰어(가|간|갈|와|$))/],
]

/** Look like a noun with a particle, but are words of their own: "별로" is "not really", not "to the star" */
const OTHER_WORDS = new Set(
  "별로야 별나 비만 비로 비나 불만 산만 달인 잠만 잠가 잠인 바람나 문의 문인".split(" ")
)

/** Words around it decide. Empty strings stand for the start and the end */
type Rule = (form: string, before: string, after: string) => IconName | undefined

const COUNTED = /^(한|두|세|석|네|넉|몇|여러|이번|지난|다음|매|열|첫|이|반)$/
const WIND = /(부|불어오|불어가|스치|스쳐가|흔들리|흩날리|지나가|스며드|차가운|시원한|따뜻한)(는)?$/

const KOREAN_RULES: Record<string, Rule> = {
  // "별로" alone is "not really". "별 수 없다" and "별 생각 없이" mean "no special ..."
  별: (form, _, after) => {
    if (form === "별로") return /^(가자|떠나|날아)/.test(after) ? "star" : undefined
    return /^(수|볼|일|생각|거|것|게|걸|말|뜻|다른|탈|문제|의미|상관|감흥|관심|느낌|기대|이유|짓|소리|소용)/.test(after) ? undefined : "star"
  },
  // A month, as in "두 달", or "sweet"
  달: (form, before, after) =>
    COUNTED.test(before) || (form === "달아" && before !== form && after !== form) ? undefined : "moon-stars",
  // "~하는 바람에" means "because", "내 바람" means "my wish"
  바람: (form, before) =>
    (form === "바람에" && /는$/.test(before) && !WIND.test(before)) || /^(내|나의|네|너의|우리의|작은|유일한|간절한)$/.test(before)
      ? undefined
      : "wind",
  // Snow or eyes
  눈: (form, before, after) => {
    if (/^(내리|내려|내린|내릴|오는|오던|온|올|와|왔|쌓|녹|덮|펑펑|송이)/.test(after)) return "snowflake"
    if (/^부[시셔신]/.test(after)) return "sparkle"
    if (form === "눈처럼") return /^(하얀|하얗|하얘|흰|희|차|녹)/.test(after) ? "snowflake" : undefined
    if (/^(감|뜨|뜬|떠|떴|마주|맞추|맞춰|비비|깜빡|깜박|가리|가려|멀|떼|피하|돌리|붓|퉁퉁|보|봐|바라)/.test(after)) return "eye"
    return /^(네|내|니|너의|나의|그대|그대의|그녀의|까만|맑은|두|예쁜|깊은)$/.test(before) ? "eye" : undefined
  },
  // Switching a light on or off
  불: (_, __, after) => (/^(켜|켠|켤|꺼|껐|끄|끈|끌)/.test(after) ? "lightbulb" : "fire"),
  // "비 마이 러브" is "be my love"
  비: (_, __, after) => (/^마이/.test(after) ? undefined : "cloud-rain"),
  // Also "bought" and "lived"
  산: (form, _, after) => (form !== "산" || /^(위|너머|정상|꼭대기|속|아래)/.test(after) ? "mountains" : undefined),
  // Also "distance"
  거리: (form, _, after) =>
    /^거리(에|에서|에선|로|마다|위|위에|위를)$/.test(form) ? "buildings" : /^(걷|걸|헤매|헤맨|나서|누비)/.test(after) ? "buildings" : undefined,
  // "할 지도 몰라" means "might"
  지도: (_, before, after) => (/^(몰|모르)/.test(after) || endsInNOrL(before) ? undefined : "map-trifold"),
  // "아모르 파티" is "amor fati"
  파티: (_, before) => (before === "아모르" ? undefined : "confetti"),
  // "너에게 달려 있어" means "it depends on you"
  달려: (_, before, after) => (/^있/.test(after) && /(에|에게|한테)$/.test(before) ? undefined : "person-simple-run"),
  // "기타 등등" means "and so on"
  기타: (_, __, after) => (/^등/.test(after) ? undefined : "guitar"),
}

/** Verbs in front of a noun end in these two consonants, as in "할" and "빠른" */
function endsInNOrL(word: string): boolean {
  const last = (word.codePointAt(word.length - 1) ?? 0) - 0xac00
  return last >= 0 && last < 11172 && (last % 28 === 4 || last % 28 === 8)
}

const PRONOUN = /^(i|you|we|they|he|she|it)$/
const ENGLISH_RULES: Record<string, Rule> = {
  time: (_, before) => (/^(of|stop|stops|stopped|waste|wasting|back|through|rewind|freeze)$/.test(before) ? "clock" : undefined),
  lie: (_, before, after) => (isLyingDown(after) || before === "to" ? undefined : "masks"),
  lying: (_, __, after) => (isLyingDown(after) ? undefined : "masks"),
  call: (_, __, after) => (after === "me" || after === "you" ? "phone" : undefined),
  drive: (_, __, after) => (/^(me|you|him|her|us|them)$/.test(after) ? undefined : "car"),
  driving: (_, __, after) => (/^(me|you|him|her|us|them)$/.test(after) ? undefined : "car"),
  rose: (_, before) => (PRONOUN.test(before) ? undefined : "flower-tulip"),
  light: (_, __, after) => (/^(as|it|up)$/.test(after) ? undefined : "sparkle"),
  hold: (_, __, after) => (/^(my|your|hands?)$/.test(after) ? "hand" : undefined),
  watch: (_, before) => (/^(my|your|a|the)$/.test(before) ? "clock" : undefined),
  running: (_, __, after) => (after === "out" ? undefined : "person-simple-run"),
  dying: (_, __, after) => (/^(to|for)$/.test(after) ? undefined : "skull"),
  mountain: (_, __, after) => (after === "dew" ? undefined : "mountains"),
  home: (_, before) => (before === "hit" ? undefined : "house"),
  game: (_, before) => (before === "big" ? undefined : "game-controller"),
}
function isLyingDown(after: string) {
  return /^(down|here|there|in|on|next|beside|with|awake|still|under|back|together)$/.test(after)
}

const english = new Map<string, IconName>()
const korean = new Map<string, IconName>()
for (const [name, [ko, en]] of Object.entries(WORDS) as [IconName, [string, string]][]) {
  for (const word of en.split(" ")) english.set(word, name)
  for (const stem of ko.split(" ")) korean.set(stem, name)
}
// Longest first, so "불빛" is not read as "불"
const stems = [...new Set([...korean.keys(), ...Object.keys(KOREAN_RULES)])].sort((a, b) => b.length - a.length)
const koreanNoun = new RegExp(`^(${stems.join("|")})${PARTICLES}$`)
const englishWithParticle = new RegExp(`^([a-z'’.-]+?)${PARTICLES}$`)

const plainWord = (word: string) => word.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "")

/** "love's", "l-o-v-e", "lovey-dovey" and "love를" are read as the plain English word */
function plainEnglish(word: string): string {
  const own = (englishWithParticle.exec(word)?.[1] ?? word).replace(/['’]s$/, "")
  const parts = own.split(/[.-]/)
  return parts.every((part) => part.length === 1) ? parts.join("") : english.has(own) ? own : parts[0]
}

function iconName(word: string, before: string, after: string): IconName | undefined {
  if (!word || OTHER_WORDS.has(word)) return undefined
  const stem = koreanNoun.exec(word)?.[1]
  if (stem) return Object.hasOwn(KOREAN_RULES, stem) ? KOREAN_RULES[stem](word, before, after) : korean.get(stem)
  if (Object.hasOwn(ENGLISH_RULES, word)) return ENGLISH_RULES[word](word, before, after)
  return english.get(word) ?? english.get(plainEnglish(word)) ?? VERBS.find(([, beginning]) => beginning.test(word))?.[0]
}

/** The icon for a lyric word between its neighbors, or undefined when the meaning is not clear */
export function lyricIcon(word: string, before = "", after = ""): { name: string; shapes: LyricIcon } | undefined {
  const name = iconName(plainWord(word), plainWord(before), plainWord(after))
  return name && { name, shapes: LYRIC_ICONS[name] }
}

/** Which word of a phrase gets an icon */
export type PickedIcon = { word: number; name: string; shapes: LyricIcon }

/** One icon for every phrase with a clear word, so the same word always looks the same. Love goes before the others */
export function pickIcons(phrases: Phrase[]): (PickedIcon | undefined)[] {
  const words = phrases.flatMap((phrase) => phrase.words.map((word) => word.text))
  let first = 0
  return phrases.map((phrase) => {
    const found = phrase.words.flatMap((_, word) => {
      const at = first + word
      const icon = lyricIcon(words[at], words[at - 1], words[at + 1])
      return icon ? [{ word, ...icon }] : []
    })
    first += phrase.words.length
    return found.find((icon) => icon.name === "heart") ?? found[0]
  })
}
