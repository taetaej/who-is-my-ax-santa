// 쿠키 꾸미기 옵션. 화면(Cookie.tsx, 꾸미기 창)과 서버(저장할 때 검사)가 같이 쓴다.
// 나중에 늘어난 칸(얼굴·배 장식)은 예전에 저장된 모습에 없으니 cleanLook 이 기본값으로 채운다.

export const DOUGHS = {
  light: { label: '버터 쿠키', color: '#e2ac72' },
  classic: { label: '진저브레드', color: '#c27b42' },
  choco: { label: '초코 쿠키', color: '#7a4424' },
  strawberry: { label: '딸기 쿠키', color: '#eca3a3' },
  matcha: { label: '말차 쿠키', color: '#a5b86e' },
  mint: { label: '민트초코 쿠키', color: '#8fd3bd' }, // Lv.6
  blueberry: { label: '블루베리 쿠키', color: '#7480cc' }, // Lv.9
  gold: { label: '황금 쿠키', color: '#e6b422' }, // Lv.10
  cosmic: { label: '우주 쿠키', color: '#3a3c78' }, // Lv.16
  diamond: { label: '다이아 쿠키', color: '#cfeaf6' }, // Lv.25
} as const

export const HATS = {
  santa: '🎅 산타 모자',
  beanie: '🧶 방울 비니',
  elf: '🧝 엘프 모자',
  antlers: '🦌 루돌프 뿔',
  cat: '🐱 고양이 귀',
  crown: '👑 왕관',
  earmuffs: '🎧 귀마개',
  headphones: '🎵 헤드폰',
  bolt: '⚡ 번개 귀 머리띠', // Lv.3
  cap: '🧢 거꾸로 볼캡', // Lv.5
  astro: '🧑‍🚀 우주 헬멧', // Lv.7
  bucket: '🪣 버킷햇', // Lv.12
  halo: '😇 천사 고리', // Lv.18
  none: '🙂 없음',
} as const

/** 색을 고를 수 있는 머리 */
export const COLORED_HATS: readonly (keyof typeof HATS)[] = ['beanie', 'elf', 'earmuffs', 'headphones', 'cap', 'bucket']

export const EYES = {
  dot: '• • 동글',
  sparkle: '✨ 반짝',
  happy: '^ ^ 웃음',
  wink: '😉 윙크',
  sleepy: '😌 졸림',
  heart: '😍 하트 눈', // Lv.11
} as const

export const MOUTHS = {
  smile: '🙂 방긋',
  open: '😃 활짝',
  cat: 'ω 냥',
  o: '😮 오!',
  gum: '🫧 풍선껌', // Lv.9
  tongue: '😛 메롱', // Lv.13
} as const

export const CHEEKS = {
  pink: '🌸 발그레',
  freckle: '🟤 주근깨',
  sticker: '⭐ 별 스티커', // Lv.10
  none: '없음',
} as const

export const DECOS = {
  buttons: '🍬 젤리 단추',
  heart: '❤️ 하트',
  star: '⭐ 별',
  none: '없음',
} as const

export const EXTRAS = {
  none: '없음',
  glasses: '👓 안경',
  bow: '🎀 리본',
  star: '⭐ 별 핀',
  bell: '🔔 방울 목걸이',
  mittens: '🧤 벙어리장갑',
  candy: '🍭 지팡이 사탕',
  cape: '🦸 망토',
  shades: '🕶️ 선글라스', // Lv.4
  wings: '🪽 천사 날개', // Lv.5
  goggles: '🥽 스키 고글', // Lv.12
  jetpack: '🚀 WithSet 제트팩', // Lv.9
  chainbag: '👜 퀼팅 체인백', // Lv.10
  chain: '⛓️ 금 체인 목걸이', // Lv.13
} as const

/** 👕 옷 (목도리 색을 따라가는 것도 있다) */
export const OUTFITS = {
  none: '없음',
  knit: '❄️ 눈꽃 니트', // Lv.2
  padding: '🧥 롱패딩', // Lv.4
  santa: '🎅 산타 옷', // Lv.6
  hoodie: '🧥 오버핏 후드티', // Lv.8
  tux: '🤵 연말 파티 정장', // Lv.8
  overalls: '👖 멜빵바지', // Lv.9
  varsity: '🧥 야구 점퍼', // Lv.11
} as const

/** ✨ 오라: 쿠키 둘레를 도는 반짝이 (요즘 게임 이펙트처럼) */
export const AURAS = {
  none: '없음',
  snow: '❄️ 눈송이 반짝', // Lv.3
  heart: '💗 하트 퐁퐁', // Lv.7
  star: '⭐ 별빛 링', // Lv.10
  flame: '🔥 불꽃 오라', // Lv.14
  aurora: '🌌 오로라', // Lv.20
  planet: '🪐 산타 행성', // Lv.22
  legend: '🌟 전설의 황금빛', // Lv.30
} as const

/** 🎖️ 등급: 열리는 레벨로 정한다 */
export type Rarity = 'common' | 'rare' | 'epic' | 'legend'
export const rarityOf = (lv: number): Rarity => (lv >= 20 ? 'legend' : lv >= 10 ? 'epic' : lv >= 2 ? 'rare' : 'common')
export const RARITY_LABEL: Record<Rarity, string> = { common: '일반', rare: '레어', epic: '에픽', legend: '전설' }

/** 🔓 레벨이 올라야 열리는 꾸미기 (나머지는 처음부터) */
export const UNLOCKS: Record<string, number> = {
  'outfit:knit': 2,
  'hat:bolt': 3,
  'aura:snow': 3,
  'outfit:padding': 4,
  'extra:shades': 4,
  'extra:wings': 5,
  'hat:cap': 5,
  'outfit:santa': 6,
  'dough:mint': 6,
  'hat:astro': 7,
  'aura:heart': 7,
  'outfit:tux': 8,
  'outfit:hoodie': 8,
  'extra:jetpack': 9,
  'dough:blueberry': 9,
  'mouth:gum': 9,
  'outfit:overalls': 9,
  'dough:gold': 10,
  'aura:star': 10,
  'extra:chainbag': 10,
  'cheek:sticker': 10,
  'eyes:heart': 11,
  'outfit:varsity': 11,
  'extra:goggles': 12,
  'hat:bucket': 12,
  'mouth:tongue': 13,
  'extra:chain': 13,
  'aura:flame': 14,
  'dough:cosmic': 16,
  'hat:halo': 18,
  'aura:aurora': 20,
  'aura:planet': 22,
  'dough:diamond': 25,
  'aura:legend': 30,
}
export type LockKind = 'hat' | 'extra' | 'outfit' | 'dough' | 'aura' | 'eyes' | 'mouth' | 'cheek'
/** 이 꾸미기가 열리는 레벨 (처음부터 열려 있으면 1) */
export const unlockLevel = (kind: LockKind, key: string) => UNLOCKS[`${kind}:${key}`] ?? 1
/** 레벨 오르면 새로 열리는 것들 (레벨업 축하용) */
export const unlocksAt = (lv: number) => Object.entries(UNLOCKS).filter(([, l]) => l === lv).map(([k]) => k)
/** 열리는 것 하나의 이름 */
export function unlockName(k: string): string {
  const [kind, key] = k.split(':')
  const table: Record<string, Record<string, string>> = { hat: HATS, extra: EXTRAS, outfit: OUTFITS, aura: AURAS, eyes: EYES, mouth: MOUTHS, cheek: CHEEKS }
  if (kind === 'dough') return `🍪 ${DOUGHS[key as keyof typeof DOUGHS]?.label ?? key}`
  return table[kind]?.[key] ?? key
}
/** lv 보다 높은 레벨 중 가장 가까운, 꾸미기가 열리는 레벨 */
export function nextItemLevel(lv: number): number | null {
  const ls = Object.values(UNLOCKS).filter((l) => l > lv)
  return ls.length ? Math.min(...ls) : null
}

export const COLORS = ['#c62a24', '#2e7d4f', '#2f62b0', '#e0a21a', '#7a3fb0', '#e06a9a', '#1f8a8a', '#f4f1ea', '#2a2230'] as const

export type Look = {
  dough: keyof typeof DOUGHS
  hat: keyof typeof HATS
  hatColor: string
  scarf: string // 목도리 색 (장갑·망토도 이 색)
  extra: keyof typeof EXTRAS
  eyes: keyof typeof EYES
  mouth: keyof typeof MOUTHS
  cheek: keyof typeof CHEEKS
  deco: keyof typeof DECOS
  outfit: keyof typeof OUTFITS
  aura: keyof typeof AURAS
}

/** 아직 꾸미지 않은 사람은 번호로 정해지는 기본 모습 */
export function defaultLook(seed: number): Look {
  const hats: Look['hat'][] = ['santa', 'beanie', 'none', 'santa', 'beanie']
  return {
    dough: 'classic',
    hat: hats[seed % hats.length],
    hatColor: COLORS[(seed * 3 + 2) % 7],
    scarf: COLORS[seed % 7],
    extra: 'none',
    eyes: 'dot',
    mouth: 'smile',
    cheek: 'pink',
    deco: 'buttons',
    outfit: 'none',
    aura: 'none',
  }
}

const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[]
const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback)

/** 받은 값을 정해진 선택지로만 정리한다. 이상한 값·없는 칸은 기본값으로 */
export function cleanLook(input: unknown, seed = 0, level = Infinity): Look {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const d = defaultLook(seed)
  // 아직 레벨이 안 된 꾸미기는 기본값으로 (서버가 저장할 때 내 레벨을 넘겨 검사한다)
  const ok = <T extends string>(kind: LockKind, v: T, fallback: T): T => (unlockLevel(kind, v) <= level ? v : fallback)
  return {
    dough: ok('dough', pick(o.dough, keys(DOUGHS), d.dough), d.dough),
    hat: ok('hat', pick(o.hat, keys(HATS), d.hat), d.hat),
    hatColor: pick(o.hatColor, COLORS, d.hatColor),
    scarf: pick(o.scarf, COLORS, d.scarf),
    extra: ok('extra', pick(o.extra, keys(EXTRAS), d.extra), 'none'),
    eyes: ok('eyes', pick(o.eyes, keys(EYES), d.eyes), d.eyes),
    mouth: ok('mouth', pick(o.mouth, keys(MOUTHS), d.mouth), d.mouth),
    cheek: ok('cheek', pick(o.cheek, keys(CHEEKS), d.cheek), d.cheek),
    deco: pick(o.deco, keys(DECOS), d.deco),
    outfit: ok('outfit', pick(o.outfit, keys(OUTFITS), 'none'), 'none'),
    aura: ok('aura', pick(o.aura, keys(AURAS), 'none'), 'none'),
  }
}

/** 🎲 아무거나 */
export function randomLook(rand: () => number = Math.random, level = 1): Look {
  const one = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)]
  return {
    dough: one(keys(DOUGHS).filter((k) => unlockLevel('dough', k) <= level)),
    hat: one(keys(HATS).filter((k) => unlockLevel('hat', k) <= level)),
    hatColor: one(COLORS),
    scarf: one(COLORS),
    extra: one(keys(EXTRAS).filter((k) => unlockLevel('extra', k) <= level)),
    eyes: one(keys(EYES).filter((k) => unlockLevel('eyes', k) <= level)),
    mouth: one(keys(MOUTHS).filter((k) => unlockLevel('mouth', k) <= level)),
    cheek: one(keys(CHEEKS).filter((k) => unlockLevel('cheek', k) <= level)),
    deco: one(keys(DECOS)),
    outfit: one(keys(OUTFITS).filter((k) => unlockLevel('outfit', k) <= level)),
    aura: one(keys(AURAS).filter((k) => unlockLevel('aura', k) <= level)),
  }
}
