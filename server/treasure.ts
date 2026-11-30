// 🎀 보물찾기: 어느 자리가 진짜 선물인지 (서버에만 둔다. 화면 코드에 실리면 개발자 도구로 들킨다)
// 자리 목록과 위치는 src/treasure.ts. 여기 없는 자리는 전부 꽝.
// 등수와 선물 이름(TIERS)은 src/treasure.ts — 모두에게 공개되는 정보라 화면에도 실린다.
// 어려운 자리일수록 높은 등수. 자리 id 는 바꾸지 말 것 (DB 에 저장).

// ⚠️ 저장소가 공개라 아래 목록은 누구나 볼 수 있다. 실제 정답은 Vercel 환경변수 TREASURE_REAL 에 JSON 으로 두면 그걸 쓴다.
//    예) {"s07":1,"s12":2,...}  (아래 목록은 환경변수가 없을 때·개발용)
const DEFAULT_REAL: Readonly<Record<string, 1 | 2 | 3 | 4>> = {
  // 🥇 1등 (1명): 가장 어려운 곳
  s38: 1, // 🌲 우편함 뒤쪽 숲 나무 (높이 매달린 오너먼트)
  // 🥈 2등 (2명)
  s42: 2, // 🌲 마을 왼쪽 끝 숲속 눈더미
  s44: 2, // 🌲 우편함 왼쪽 등불 기둥 구석
  // 🥉 3등 (4명)
  s18: 3, // 📜 연대기 가운데 패널 뒤
  s21: 3, // ⛪ 교회 뒤 모퉁이
  s43: 3, // 🌲 마을 오른쪽 뒤 숲속 눈더미
  s28: 3, // 🔥 불멍 회의실 스피커 뒤
  // 🎁 4등 (7명)
  s01: 4, // 🎄 큰 트리 뒤쪽 가지
  s05: 4, // 🧊 얼음 연못 왼쪽
  s14: 4, // 📮 AX 우편함 뒤
  s16: 4, // ☕ AX 카페 뒤
  s23: 4, // ❄️ 눈밭 안쪽 눈더미
  s31: 4, // 🎂 파티 테이블 뒤
  s33: 4, // 🎅 입구 왼쪽 등불 기둥 안쪽 눈더미
}

function fromEnv(): Record<string, 1 | 2 | 3 | 4> | null {
  try {
    const v = JSON.parse(process.env.TREASURE_REAL ?? '') as unknown
    if (!v || typeof v !== 'object') return null
    const out: Record<string, 1 | 2 | 3 | 4> = {}
    for (const [k, t] of Object.entries(v)) if (/^s\d{2}$/.test(k) && (t === 1 || t === 2 || t === 3 || t === 4)) out[k] = t
    return Object.keys(out).length ? out : null
  } catch {
    return null
  }
}
export const REAL: Readonly<Record<string, 1 | 2 | 3 | 4>> = fromEnv() ?? DEFAULT_REAL

// 꽝을 열면 나오는 한마디 (자리마다 정해진 하나)
export const DUD_LINES = [
  '꽝! 🧝 엘프가 먹고 남은 포장지예요',
  '꽝! 오늘 일 다 했으면… 내일 일 해라 📎',
  '꽝! 안에는 회의록만 가득 📄',
  "꽝! '다음 기회에' 쪽지 한 장 💌",
  '꽝! 루돌프가 먼저 다녀갔어요 🦌',
  '꽝! 커피 쿠폰인 줄 알았는데 영수증 ☕🧾',
  '꽝! 눈덩이만 꽉 차 있어요 ❄️',
  '꽝! 산타 할아버지 양말 한 짝 🧦 (안 빨았음)',
  '꽝! AI가 만든 가짜 선물이에요 🤖',
  '꽝! 대신 칭찬 한 스푼 드려요 👏 잘하고 있어요!',
  '꽝! 빈 상자에 메아리만… 꽝… 꽝… 🔔',
  '꽝! 다른 데 진짜가 있대요 👀',
]

export const dudLine = (spotId: string) => DUD_LINES[(Number(spotId.replace(/\D/g, '')) * 7) % DUD_LINES.length]
