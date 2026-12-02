import { describe, expect, it } from 'vitest'
import { SPOTS } from '../treasure'
import { EMOTES } from './emote'
import { SLED, actionAt, groundY, onSledRun, resolve, sledPoint, sledProfile } from './world'

describe('🛷 눈썰매장', () => {
  it('꼭대기는 언덕 높이, 비탈 끝과 멀리는 0', () => {
    const top = sledPoint(-0.3)
    expect(groundY(top.x, top.z)).toBeCloseTo(SLED.h)
    const end = sledPoint(SLED.len + 0.1)
    expect(groundY(end.x, end.z)).toBe(0)
    expect(groundY(0, 0)).toBe(0)
  })
  it('내려갈수록 낮아진다', () => {
    for (let s = 0; s < SLED.len; s += 0.5) expect(sledProfile(s + 0.5)).toBeLessThanOrEqual(sledProfile(s))
  })
  it('타는 곳에서 E 로 탈 수 있고, 그 자리는 막혀 있지 않다', () => {
    const g = sledPoint(SLED.len + SLED.gate, SLED.track + 1.2)
    expect(actionAt(g.x, g.z)?.action).toBe('sled')
    const p = resolve(g.x, g.z)
    expect(Math.hypot(p.x - g.x, p.z - g.z)).toBeLessThan(0.01)
    // 계단 바로 앞에 서서 눌러도 탄다 (걸어서 갈 수 있는 자리)
    const front = resolve(sledPoint(SLED.len + 0.9, 5.75).x, sledPoint(SLED.len + 0.9, 5.75).z)
    expect(actionAt(front.x, front.z)?.action).toBe('sled')
  })
  it('언덕은 걸어서 못 올라간다', () => {
    const mid = sledPoint(SLED.len * 0.5)
    const p = resolve(mid.x, mid.z)
    expect(Math.hypot(p.x - mid.x, p.z - mid.z)).toBeGreaterThan(0.1)
  })
  it('숨은 선물 자리와 겹치지 않는다', () => {
    for (const s of SPOTS) expect(onSledRun(s.x, s.z), s.id).toBe(false)
  })
  it('미끄러져 내려온 끝자리도 막혀 있지 않다', () => {
    for (const w of [-1.3, 0, 1.3]) {
      const e = sledPoint(SLED.len + SLED.run, w)
      const p = resolve(e.x, e.z)
      expect(Math.hypot(p.x - e.x, p.z - e.z)).toBeLessThan(0.6)
    }
  })
})

describe('💬 반응', () => {
  it('숫자키 1~8 에 하나씩, id 는 겹치지 않는다', () => {
    expect(EMOTES).toHaveLength(8)
    expect(new Set(EMOTES.map((e) => e.id)).size).toBe(8)
  })
  it('받는 사람 이름이 들어간다', () => {
    for (const e of EMOTES) {
      expect(e.to('민지')).toContain('민지')
      expect(e.got('민지')).toContain('민지')
    }
  })
})

import { RECORD_MAX } from '../gameRules'
import { POWER_MAX, SLED_FAR, SPACE_ITEMS, bump, newRide, sledDistance, spaceTap, stepDown } from './sledRide'
import { SLED_JUMPS, SLED_OBSTACLES, SPACE_AT, sledLocal } from './world'

/** 꼭대기에서 출발해 끝날 때까지. slalom = 눈사람·선물상자가 앞에 있을 때만 살짝 비켜 가기 (사람처럼). push = 비탈에서 뒤에서 박힌 힘 */
function slide(power: number, slalom: boolean, lane = 1.9, push = 0, tapsPerSec = 0) {
  const r = newRide(-0.5, 0, lane, lane)
  r.w = lane
  r.phase = 'down'
  r.power = power
  let res: 'go' | 'stop' | 'crash' | 'space' = 'go'
  let maxAir = 0
  for (let i = 0; i < 60 * 80 && res === 'go'; i++) {
    let side = 0
    if (slalom) {
      const next = SLED_OBSTACLES.find((o) => o.kind !== 'bumper' && o.s > r.s - 0.6 && o.s < r.s + 3)
      if (next && Math.abs(next.w - r.w) < 0.75) side = r.w >= next.w ? 1 : -1
    }
    if (push && Math.abs(r.s - 10) < 0.05) r.v += push
    if (tapsPerSec && i % Math.round(60 / tapsPerSec) === 0) spaceTap(r)
    res = stepDown(r, 1 / 60, side)
    maxAir = Math.max(maxAir, r.air)
  }
  return { res, dist: sledDistance(r.s), maxAir }
}

describe('🛷 썰매 기록', () => {
  it('서버가 쓰는 기록 최댓값이 실제 최대 거리와 같다', () => {
    expect(RECORD_MAX.sled).toBeCloseTo(SLED_FAR, 5)
  })
  it('똑바로만 가면 슬라롬 눈사람에 박는다', () => {
    expect(slide(POWER_MAX, false, 0).res).toBe('crash')
  })
  it('중간 점프대로 날면 그 아래 장애물에 안 박힌다', () => {
    const r = newRide(SLED_JUMPS[1].end - 0.3, 0, 1.6)
    r.phase = 'down'
    r.w = 1.6 // 19.8m 선물상자 줄
    r.v = 6
    let res = 'go'
    for (let i = 0; i < 60 && res === 'go' && r.s < 20.2; i++) res = stepDown(r, 1 / 60, 0)
    expect(res).toBe('go')
  })
  it('점프대에서 날아오른다', () => {
    expect(slide(2, true).maxAir).toBeGreaterThan(0.5)
  })
  it('눈사람을 피하면 끝까지 미끄러지고, 힘을 모을수록 멀리 간다', () => {
    const weak = slide(0, true)
    const strong = slide(POWER_MAX, true)
    expect(weak.res).toBe('stop')
    expect(strong.res).toBe('stop')
    expect(strong.dist).toBeGreaterThan(weak.dist + 2)
    expect(strong.dist).toBeLessThan(SPACE_AT) // 혼자 힘으로는 우주까지 쉽지 않다
  })
  it('🚀 빠르게 오면 우주 점프대에서 우주로 날아가고, 날아간 거리까지 기록된다', () => {
    const fly = slide(POWER_MAX, true, 1.9, 1.6)
    expect(fly.res).toBe('space')
    expect(fly.dist).toBeGreaterThan(SPACE_AT + 3)
    expect(fly.dist).toBeLessThanOrEqual(SLED_FAR)
  })
  it('🚀 우주에서 Space 연타하면 위로 솟고 더 오래 날아 더 멀리 가지만, 연료가 있어 최댓값을 넘지 않는다', () => {
    const coast = slide(POWER_MAX, true, 1.9, 1.6)
    const mash = slide(POWER_MAX, true, 1.9, 1.6, 8)
    expect(mash.res).toBe('space')
    expect(mash.maxAir).toBeGreaterThan(coast.maxAir + 3)
    expect(mash.dist).toBeGreaterThan(coast.dist + 8)
    expect(slide(POWER_MAX, true, 1.9, 6, 12).dist).toBeLessThanOrEqual(SLED_FAR)
  })
  it('⛽ 우주 아이템: 연료는 부스터를 다시 채우고 ⭐ 별은 빨라진다. 한 판에 한 번씩만', () => {
    const it0 = SPACE_ITEMS[0]
    const r = newRide(it0.s - 0.05, 0, it0.w, it0.w)
    r.phase = 'down'
    r.w = it0.w
    r.air = it0.h
    r.v = 2
    r.spaceT = 5
    stepDown(r, 1 / 60, 0)
    expect(r.picked).toBe('fuel')
    expect(r.spaceT).toBeLessThan(3)
    expect(r.got[0]).toBe(true)
    r.spaceT = 5
    stepDown(r, 1 / 60, 0)
    expect(r.picked).toBe(null) // 두 번은 못 먹는다
    expect(SPACE_ITEMS.some((x) => x.kind === 'star')).toBe(true)
  })
  it('썰매끼리 부딪히면 옆으로 튕기고, 뒤에서 박은 쪽은 느려진다', () => {
    const r = newRide(3, 0)
    r.phase = 'down'
    r.v = 4
    expect(bump(r, { s: 3.3, w: 0.2 }, 1)).toBe(true)
    expect(r.wv).toBeLessThan(0)
    expect(r.v).toBeLessThan(4)
    expect(bump(r, { s: 3.3, w: 0.2 }, 1.1)).toBe(false) // 잠깐은 다시 안 튕긴다
    expect(bump(r, { s: 9, w: 0 }, 5)).toBe(false) // 멀면 안 부딪힘
  })
})

import { pickLane, shiftLane, climbPath } from './sledRide'
import { ISLAND_EDGE, SLED_LANES, STAIRS } from './world'

describe('🛷 여럿이 타는 넓은 썰매장', () => {
  it('꼭대기 줄은 이미 있는 사람과 가장 먼 곳, 계단 길은 그 줄에서 끝난다', () => {
    expect(SLED_LANES.every((l) => Math.abs(l) < SLED.track - 0.3)).toBe(true)
    expect(pickLane([SLED_LANES[0]])).toBe(SLED_LANES[3])
    expect(pickLane([-1.9, 1.9])).not.toBe(-1.9)
    expect(climbPath(12, 4, 0.65).at(-1)).toEqual({ s: -0.5, w: 0.65 })
  })
  it('꼭대기에서 ←→ 로 줄을 옮기되 길 밖으로는 못 간다', () => {
    const r = newRide(-0.5, 0, 0, 0)
    for (let i = 0; i < 300; i++) shiftLane(r, 1 / 60, 1)
    expect(r.w).toBeCloseTo(SLED.track - 0.4)
  })
  it('범퍼 눈더미는 끝내지 않고 옆으로 튕겨 낸다', () => {
    const r = newRide(4.0, 0)
    r.phase = 'down'
    r.w = -1.3
    r.v = 5
    let res: string = 'go'
    let pillowed = false
    for (let i = 0; i < 30 && res === 'go'; i++) {
      res = stepDown(r, 1 / 60, 0)
      pillowed ||= r.pillowed
    }
    expect(res).toBe('go')
    expect(pillowed).toBe(true)
    expect(Math.abs(r.wv)).toBeGreaterThan(1)
  })
  it('자리 ↔ (s, w) 가 서로 맞는다 (우주까지)', () => {
    for (const s of [-3, 0, 10, 18.5, 22, 28, SPACE_AT, SPACE_AT + 6])
      for (const w of [-3, 0, 2.5]) {
        const p = sledPoint(s, w)
        const q = sledLocal(p.x, p.z)
        expect(q.s).toBeCloseTo(s, 4)
        expect(q.w).toBeCloseTo(w, 4)
      }
  })
  it('산과 계단이 섬 안에 있다', () => {
    for (const [s, w] of [
      [-SLED.deck - SLED.back, -SLED.half],
      [SLED.len, STAIRS.w + STAIRS.half],
      [SLED.len + SLED.run, -SLED.track - 0.6],
    ])
      expect(Math.hypot(sledPoint(s, w).x, sledPoint(s, w).z)).toBeLessThan(ISLAND_EDGE - 1)
  })
})

import { FAIR_MAX, FAIR_MIN, fairLayout, practiceRun } from './sledRide'
import { SLED_GAP, sledLayout, sledSeed } from './world'

describe('🎲 장애물 랜덤 배치', () => {
  it('같은 시간대(5분)에는 모두에게 같은 배치, 시간대가 바뀌면 다른 배치', () => {
    const t = Date.UTC(2026, 11, 3, 1, 2, 0)
    expect(sledSeed(t)).toBe(sledSeed(t + 60_000))
    expect(fairLayout(sledSeed(t))).toEqual(fairLayout(sledSeed(t + 60_000)))
    expect(fairLayout(sledSeed(t))).not.toEqual(fairLayout(sledSeed(t + 5 * 60_000)))
  })
  it('줄마다 지나갈 틈이 있고, 점프대 위에는 장애물이 없다', () => {
    for (let seed = 0; seed < 200; seed++) {
      const obs = sledLayout(seed)
      const forest = obs.filter((o) => o.kind !== 'bumper')
      for (const a of forest)
        for (const b of forest) if (a !== b && Math.abs(a.s - b.s) < 1) expect(Math.abs(a.w - b.w)).toBeGreaterThanOrEqual(SLED_GAP)
      for (const o of obs) {
        expect(Math.abs(o.w)).toBeLessThan(SLED.track)
        for (const J of SLED_JUMPS) expect(o.s > J.end - J.len - 0.3 && o.s < J.end + 0.2).toBe(false)
        expect(o.s).toBeLessThan(SPACE_AT - SLED.spaceLen)
      }
    }
  })
  it('쓰는 배치는 난이도가 비슷하다 (혼자 잘 타면 24~30m)', () => {
    for (let seed = 1000; seed < 1030; seed++) {
      const obs = fairLayout(seed)
      const best = Math.max(...[-1.9, -0.65, 0.65, 1.9].map((l) => practiceRun(obs, l).dist))
      expect(best).toBeGreaterThanOrEqual(FAIR_MIN)
      expect(best).toBeLessThanOrEqual(FAIR_MAX)
    }
  })
})
