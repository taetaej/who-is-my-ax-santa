import { ROSTER, ADMINS } from './roster.js'

/**
 * DB 접근 계층.
 * - DATABASE_URL 이 있으면 Neon(Postgres, HTTP 드라이버) — Vercel 배포용
 * - 없으면 PGlite(WASM 내장 Postgres, .data/pglite 파일) — 로컬 개발용, 설치·계정 불필요
 * 두 경우 모두 같은 Postgres SQL 을 쓴다.
 */
type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>

let ready: Promise<Query> | null = null

export function db(): Promise<Query> {
  ready ??= connect().then(async (q) => {
    await migrate(q)
    return q
  })
  return ready
}

async function connect(): Promise<Query> {
  const url = process.env.DATABASE_URL
  if (url) {
    const { neon } = await import('@neondatabase/serverless')
    const sql = neon(url)
    return async (text, params = []) => (await sql.query(text, params)) as never
  }
  const { PGlite } = await import('@electric-sql/pglite')
  const { mkdirSync } = await import('node:fs')
  const dir = process.env.PGLITE_DIR ?? './.data/pglite'
  mkdirSync(dir, { recursive: true })
  const pg = new PGlite(dir)
  return async (text, params = []) => (await pg.query(text, params)).rows as never
}

async function migrate(q: Query) {
  await q(`create table if not exists players (
    id serial primary key,
    name text not null unique,
    is_admin boolean not null default false,
    pin_hash text,
    failed_attempts int not null default 0,
    locked_until timestamptz,
    session_version int not null default 0,
    manito_opened_at timestamptz,
    profile jsonb
  )`)
  // 쿠키 꾸미기 (나중에 추가된 칸)
  await q(`alter table players add column if not exists look jsonb`)
  // 🌱 새로 온 사람 (아직 팀과 같이 일해 본 적이 없음): 어워즈 인터뷰 질문이 첫인상·기대로 바뀐다
  await q(`alter table players add column if not exists newcomer boolean not null default false`)
  // 메시지 트리: 하루에 한 사람당 한 장 (오늘의 질문에 대한 답). 모두가 이름과 함께 본다
  await q(`create table if not exists messages (
    id serial primary key,
    player_id int not null references players(id),
    day text not null,
    body text not null,
    created_at timestamptz not null default now(),
    unique (player_id, day)
  )`)
  // 🤖 메시지 트리 하루 정리 (지난 날만). summary 가 비어 있으면 누가 쓰는 중 (started_at 2분 넘으면 다시 쓴다)
  await q(`create table if not exists tree_digests (
    day text primary key,
    summary text,
    keywords text[] not null default '{}',
    started_at timestamptz not null default now()
  )`)
  // 📖 엘프 일지 (정리 방식 v2~): 헤드라인 · 숫자로 본 그날 · 그날의 한 줄. v 가 낮은 날은 다음에 열 때 새로 쓴다 (실패하면 예전 정리를 그대로 둔다)
  await q(`alter table tree_digests add column if not exists title text`)
  await q(`alter table tree_digests add column if not exists picks jsonb not null default '[]'`)
  await q(`alter table tree_digests add column if not exists v int not null default 1`)
  await q(`alter table tree_digests add column if not exists glance text`)
  await q(`create table if not exists hearts (
    message_id int not null references messages(id) on delete cascade,
    player_id int not null references players(id),
    primary key (message_id, player_id)
  )`)
  // AX 어워즈: 동료에게 주는 키워드. 한 사람이 한 사람에게 한 줄 (칩 id 목록 + 직접 쓴 키워드)
  // 누가 누구에게 줬는지는 어떤 API 로도 돌려주지 않는다. 공개일엔 받은 사람별로 합친 결과만 연다.
  await q(`create table if not exists keywords (
    giver_id int not null references players(id),
    receiver_id int not null references players(id),
    chips text[] not null default '{}',
    custom text,
    updated_at timestamptz not null default now(),
    primary key (giver_id, receiver_id)
  )`)
  // 🧝 엘프 인터뷰 문답 (질문 3개). 화면에서는 준 사람만 다시 본다
  await q(`alter table keywords add column if not exists chat jsonb`)
  // 🏆 상장: 공개일 전에 운영자가 Claude Code 로 쓰고(scripts/awards.ts) 운영 화면에서 고친다. 공개일에 받은 사람별로 열린다
  await q(`create table if not exists award_cards (
    player_id int primary key references players(id),
    title text not null,
    citation text not null,
    updated_at timestamptz not null default now()
  )`)
  // 🎀 보물찾기: 진짜 선물. 자리 하나는 한 사람만(spot 기본 키), 한 사람은 하나만(player_id unique)
  await q(`create table if not exists treasure_finds (
    spot text primary key,
    player_id int not null unique references players(id),
    found_at timestamptz not null default now()
  )`)
  // 꽝: 누가 어느 자리를 열어 봤는지 (그 사람 화면에만 "열린 상자"로 남는다)
  await q(`create table if not exists treasure_duds (
    player_id int not null references players(id),
    spot text not null,
    primary key (player_id, spot)
  )`)
  // 산타 → 마니또. 운영자 화면과 어떤 API 에서도 이 테이블 전체를 돌려주지 않는다 (PRD 4.2)
  await q(`create table if not exists matches (
    santa_id int primary key references players(id),
    target_id int not null unique references players(id)
  )`)
  // 마니또 소개서 (PRD 5.5). 쓴 사람(산타) 기준으로 한 장. 공개일 전에는 본인만 읽는다
  await q(`create table if not exists letters (
    santa_id int primary key references players(id),
    body jsonb not null,
    submitted_at timestamptz,
    updated_at timestamptz not null default now()
  )`)
  // 🔍 내 산타 추리노트 (src/guess.ts). 쓴 사람 기준 한 장. 공개일 전에는 본인만 읽는다
  await q(`create table if not exists guesses (
    player_id int primary key references players(id),
    body jsonb not null,
    updated_at timestamptz not null default now()
  )`)
  // 🛷 눈썰매 기록판: 사람마다 최고 기록과 탄 횟수
  await q(`create table if not exists sled_runs (
    player_id int primary key references players(id),
    best real not null,
    runs int not null default 1,
    updated_at timestamptz not null default now()
  )`)
  // 🎮 놀이 기록 (🛷 썰매 거리 m, ⛄ 눈굴리기 지름 cm): 사람·종류마다 최고 기록과 횟수
  await q(`create table if not exists game_records (
    player_id int not null references players(id),
    kind text not null,
    best real not null,
    runs int not null default 1,
    updated_at timestamptz not null default now(),
    primary key (player_id, kind)
  )`)
  await q(`alter table game_records add column if not exists last_at timestamptz`)
  // 🌅 오늘의 기록 (날마다 새로 겨루는 판): 사람·종류·날짜마다 최고 기록
  await q(`create table if not exists record_daily (
    player_id int not null references players(id),
    kind text not null,
    day text not null,
    best real not null,
    updated_at timestamptz not null default now(),
    primary key (player_id, kind, day)
  )`)
  // ⭐ 놀이 XP: 하루·종류마다 모은 양 (하루 상한을 지키려고 날짜별로 센다)
  await q(`create table if not exists xp_daily (
    player_id int not null references players(id),
    day text not null,
    kind text not null,
    xp int not null default 0,
    primary key (player_id, day, kind)
  )`)
  await q(`alter table xp_daily add column if not exists last_at timestamptz`)
  // 🔢 받은 횟수 (XP 하루 상한과 상관없이 센다 → 눈싸움 KO 순위). 12/2 에 생긴 칸이라 예전 줄은 비어 있고, 그때는 xp ÷ 한 번 양으로 센다
  await q(`alter table xp_daily add column if not exists n int`)
  // 🤖 사람마다 하루에 부른 Claude 횟수 (API 요금 지키기)
  await q(`create table if not exists ai_calls (
    player_id int not null,
    day text not null,
    n int not null default 0,
    primary key (player_id, day)
  )`)
  // 🎅 산타 미션 체크 (src/schedule.ts). 나만 보고, XP 계산에 쓴다
  await q(`create table if not exists mission_checks (
    player_id int not null references players(id),
    mission text not null,
    done_at timestamptz not null default now(),
    primary key (player_id, mission)
  )`)
  // 📸 산타가 마을에서 챙길 사람과 찍은 사진 (산타마다 한 장, 공개일 발표 화면에서만 열림)
  await q(`create table if not exists santa_photos (
    santa_id int primary key references players(id),
    image text not null,
    taken_at timestamptz not null default now()
  )`)
  await q(`create table if not exists settings (key text primary key, value text not null)`)
  await q(`insert into settings (key, value) values ('phase', 'READY') on conflict (key) do nothing`)
  for (const name of ROSTER) {
    await q(`insert into players (name, is_admin) values ($1, $2) on conflict (name) do nothing`, [
      name,
      ADMINS.includes(name),
    ])
  }
  // 🛠 운영자 명단이 바뀌면 이미 있는 사람에게도 반영 (insert 는 처음 한 번만이라서)
  await q(`update players set is_admin = (name = any($1::text[])) where is_admin <> (name = any($1::text[]))`, [ADMINS])
}

export type Phase = 'READY' | 'ACTIVE' | 'REVEAL'
export const PHASES: Phase[] = ['READY', 'ACTIVE', 'REVEAL']

export async function getPhase(): Promise<Phase> {
  const q = await db()
  const [row] = await q<{ value: Phase }>(`select value from settings where key = 'phase'`)
  return row.value
}
