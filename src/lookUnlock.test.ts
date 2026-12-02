import { describe, expect, it } from 'vitest'
import { cleanLook, randomLook, unlockLevel, unlockName, unlocksAt } from './look'

describe('🔓 레벨로 열리는 꾸미기', () => {
  it('레벨이 모자라면 저장할 때 기본값으로 바뀐다', () => {
    const want = { hat: 'astro', outfit: 'tux', extra: 'jetpack', dough: 'gold' }
    const low = cleanLook(want, 1, 2)
    expect(low.hat).not.toBe('astro')
    expect(low.outfit).toBe('none')
    expect(low.extra).toBe('none')
    expect(low.dough).not.toBe('gold')
    const high = cleanLook(want, 1, 10)
    expect(high).toMatchObject(want)
  })
  it('레벨 안 넘기면(화면에서 남 모습 그릴 때) 그대로 보여 준다', () => {
    expect(cleanLook({ outfit: 'padding' }, 1).outfit).toBe('padding')
  })
  it('열리는 레벨표', () => {
    expect(unlockLevel('outfit', 'knit')).toBe(2)
    expect(unlockLevel('hat', 'santa')).toBe(1)
    expect(unlocksAt(3)).toEqual(['hat:bolt', 'aura:snow'])
    for (let i = 0; i < 30; i++) {
      const l = randomLook(Math.random, 1)
      expect(l.outfit).toBe('none')
      expect(['bolt', 'astro']).not.toContain(l.hat)
    }
  })
})

describe('🎁 오라·새 아이템', () => {
  it('오라도 레벨이 모자라면 저장 때 빠진다', () => {
    expect(cleanLook({ aura: 'legend' }, 1, 12).aura).toBe('none')
    expect(cleanLook({ aura: 'flame' }, 1, 14).aura).toBe('flame')
  })
  it('열리는 것마다 이름이 있다', () => {
    for (let lv = 2; lv <= 30; lv++) for (const k of unlocksAt(lv)) expect(unlockName(k)).not.toBe(k.split(':')[1])
  })
  it('🫧 Lv.9~13 새 꾸미기: 얼굴(눈·입·볼)도 레벨로 잠긴다', () => {
    const want = { mouth: 'gum', eyes: 'heart', cheek: 'sticker', outfit: 'overalls', extra: 'chainbag', hat: 'bucket' }
    const low = cleanLook(want, 1, 8)
    expect(low.mouth).not.toBe('gum')
    expect(low.eyes).not.toBe('heart')
    expect(low.cheek).not.toBe('sticker')
    expect(low.outfit).toBe('none')
    expect(low.extra).toBe('none')
    expect(cleanLook(want, 1, 13)).toMatchObject(want)
    for (let i = 0; i < 40; i++) expect(['gum', 'tongue']).not.toContain(randomLook(Math.random, 8).mouth)
  })
})
