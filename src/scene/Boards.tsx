import { useEffect, useState } from 'react'
import * as THREE from 'three'
import { api, type RecordBoard as RecordData, type XpBoard as XpData } from '../api'
import type { RecordKind } from '../gameRules'
import { emotes } from './emote'
import { game, recordStore, xpStore } from './game'
import { TextSign, type TextLine } from './TextSign'
import type { V3 } from './world'

// 🏆 나무 기록판: 🛷 썰매 · ⛄ 눈굴리기 · ⭐ 레벨 순위. 1~5위와 (5위 밖이면) 내 순위.

const POST = new THREE.MeshStandardMaterial({ color: '#6a4428', roughness: 0.8 })
const MEDALS = ['🥇', '🥈', '🥉', '4.', '5.']

function Sign({ lines, position, rotation = 0, tall = false }: { lines: TextLine[]; position: V3; rotation?: number; tall?: boolean }) {
  // tall = 오늘의 판까지 같이 쓰는 큰 판
  const h = tall ? 1.85 : 1.05
  const cy = tall ? 1.55 : 1.2
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {[-0.75, 0.75].map((x) => (
        <mesh key={x} position={[x, cy / 2 + 0.15, -0.03]} material={POST} castShadow>
          <cylinderGeometry args={[0.05, 0.05, cy + 0.3, 8]} />
        </mesh>
      ))}
      <mesh position={[0, cy, -0.04]} material={POST} castShadow>
        <boxGeometry args={[1.75, h + 0.1, 0.05]} />
      </mesh>
      <TextSign lines={lines} w={1.65} h={h} position={[0, cy, 0]} bg="#1f2350" radius={0.06} glow />
    </group>
  )
}

const rows = <T extends { name: string; me: boolean; rank: number }>(top: T[], mine: T | null, show: (r: T) => string): TextLine[] => [
  ...(top.length
    ? top.map((r, i) => ({ text: `${MEDALS[i]} ${r.name}  ${show(r)}`, size: 0.12, color: r.me ? '#ffcf4a' : '#ffffff', weight: 800, kr: true, gap: 0.03 }))
    : [{ text: '아직 기록이 없어요', size: 0.11, color: '#ffffff', kr: true }]),
  ...(mine && mine.rank > 5 ? [{ text: `나 ${mine.rank}위 ${show(mine)}`, size: 0.1, color: '#ffcf4a', weight: 800, kr: true, gap: 0.04 }] : []),
]

const UNIT: Record<RecordKind, (v: number) => string> = { sled: (v) => `${v.toFixed(1)}m`, roll: (v) => `${Math.round(v)}cm` }
const TITLE: Record<RecordKind, string> = { sled: '🏆 썰매 명예의 전당', roll: '⛄ 눈굴리기 명예의 전당' }
const TITLE_SHORT: Record<RecordKind, string> = { sled: '썰매왕', roll: '눈굴리기왕' }

/** 🛷 ⛄ 기록판: 다 하고 나면 기록을 올리고 판을 새로 그린다. 신기록이면 XP.
 *  🌅 오늘의 판(날마다 새로)도 같이 보여 주고, 1위가 바뀌면 마을 모두에게 알린다 */

export function RecordBoard({ kind, footer, position, rotation }: { kind: RecordKind; footer: string; position: V3; rotation?: number }) {
  const [board, setBoard] = useState<RecordData | null>(null)
  useEffect(() => {
    let alive = true
    let king: string | null = null // 지금까지 본 1위 (이름·기록)
    const take = (b: RecordData) => {
      if (!alive) return
      const top = b.top[0]
      const now = top ? `${top.name}/${top.best}` : null
      // 👑 1위가 바뀌었다! (처음 불러올 때는 조용히)
      if (king !== null && now && now !== king && top && !top.me) emotes.toast?.(`👑 ${TITLE_SHORT[kind]} 새 1위! ${top.name}님 ${UNIT[kind](top.best)} — 도전하러 가 볼까요?`)
      king = now
      setBoard(b)
      recordStore.set(kind, b)
    }
    const load = () => void api.records(kind).then(take).catch(() => {})
    load()
    const t = setInterval(load, 20_000)
    game.finish[kind] = (value, crashed) => {
      void api
        .saveRecord(kind, value)
        .then((b) => {
          if (!alive) return
          take(b)
          const me = b.mine
          game.gainXp?.(kind)
          if (b.newBest && me) {
            game.gainXp?.('best')
            const up = b.prevRank && b.prevRank > me.rank ? ` ⬆️ ${b.prevRank}위 → ${me.rank}위` : ` 지금 ${me.rank}위`
            const who = b.passed?.length ? ` · ${b.passed.slice(0, 3).join(', ')}님 추월!` : ''
            emotes.toast?.(`🏆 ${crashed ? '박았지만 ' : ''}내 최고 기록 ${UNIT[kind](b.value)}!${up}${who}${kind === 'sled' ? ' · 💰 BudgetOpt 2.0 이 최적화한 기록!' : ''}`)
          } else if (b.todayBest && b.today?.find((r) => r.me)?.rank === 1) emotes.toast?.(`🌅 오늘의 ${TITLE_SHORT[kind]} 1위! ${UNIT[kind](b.value)} (내 최고 ${me ? UNIT[kind](me.best) : '-'})`)
          else if (me) {
            const above = b.all?.[me.rank - 2]
            const gap = above ? ` · ${me.rank - 1}위 ${above.name}님까지 ${UNIT[kind](Math.max(0.1, above.best - me.best))}` : ''
            emotes.toast?.(`${kind === 'sled' ? '🛷' : '⛄'} ${UNIT[kind](b.value)} · 내 최고 ${UNIT[kind](me.best)} (${me.rank}위)${gap}`)
          }
        })
        .catch((e: Error) => emotes.toast?.(`⚠️ ${e.message}`))
    }
    return () => {
      alive = false
      clearInterval(t)
      delete game.finish[kind]
    }
  }, [kind])
  const today = board?.today ?? []
  const lines: TextLine[] = [
    { text: TITLE[kind], size: 0.16, color: '#ffe7a8', weight: 900, kr: true, gap: 0.06 },
    ...rows(board?.top ?? [], board?.mine ?? null, (r) => UNIT[kind](r.best)),
    { text: `🌅 오늘의 ${TITLE_SHORT[kind]} (매일 새로!)`, size: 0.12, color: '#9fe3ff', weight: 900, kr: true, gap: 0.03 },
    ...(today.length
      ? today.slice(0, 3).map((r, i) => ({ text: `${MEDALS[i]} ${r.name}  ${UNIT[kind](r.best)}`, size: 0.105, color: r.me ? '#ffcf4a' : '#e6f3ff', weight: 800, kr: true, gap: 0.02 }))
      : [{ text: '오늘 첫 기록의 주인공은?', size: 0.1, color: '#e6f3ff', kr: true }]),
    { text: footer, size: 0.085, color: '#c9d6ff', kr: true, gap: 0.06 },
  ]
  return <Sign lines={lines} position={position} rotation={rotation} tall />
}

/** ⭐ 레벨 순위판 */
export function XpBoard({ position, rotation }: { position: V3; rotation?: number }) {
  const [board, setBoard] = useState<XpData | null>(xpStore.board)
  useEffect(() => {
    xpStore.listeners.add(setBoard)
    return () => void xpStore.listeners.delete(setBoard)
  }, [])
  const lines: TextLine[] = [
    { text: '⭐ 산타 행성 레벨 순위', size: 0.15, color: '#ffe7a8', weight: 900, kr: true, gap: 0.06 },
    ...rows(board?.top ?? [], board?.mine ?? null, (r) => `Lv.${r.lv}`),
    { text: '놀이 · 리포트 · 트리 · 선물 찾기로 XP!', size: 0.08, color: '#c9d6ff', kr: true, gap: 0.06 },
  ]
  return <Sign lines={lines} position={position} rotation={rotation} />
}

/** ⚔️ 오늘의 눈싸움 왕: 오늘 기절시킨 수 1~5위 (30초마다 새로) */
export function ArenaBoard({ position, rotation }: { position: V3; rotation?: number }) {
  const [top, setTop] = useState<{ rank: number; name: string; kos: number; me: boolean }[] | null>(null)
  const [reach, setReach] = useState(0)
  useEffect(() => {
    let alive = true
    const load = () => void api.arenaToday().then((b) => {
          if (!alive) return
          setTop(b.top)
          setReach(b.reach ?? 0)
        }).catch(() => {})
    load()
    const t = setInterval(load, 30_000)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [])
  const lines: TextLine[] = [
    { text: '⚔️ 오늘의 눈싸움 왕', size: 0.16, color: '#ffe7a8', weight: 900, kr: true, gap: 0.06 },
    ...(top?.length
      ? top.map((r, i) => ({ text: `${MEDALS[i]} ${r.name}  ${r.kos} KO`, size: 0.12, color: r.me ? '#ffcf4a' : '#ffffff', weight: 800, kr: true, gap: 0.03 }))
      : [{ text: '오늘 첫 KO 의 주인공은?', size: 0.11, color: '#ffffff', kr: true }]),
    { text: `📡 오늘 마을 총 도달 ${reach.toLocaleString()}회 · Reach Caster 집계`, size: 0.09, color: '#9fe8ff', weight: 800, kr: true, gap: 0.03 },
    { text: 'F 꾹 = 세게 · 받침대 아이템 · 쓰러진 동료는 E 3번', size: 0.08, color: '#c9d6ff', kr: true, gap: 0.06 },
  ]
  return <Sign lines={lines} position={position} rotation={rotation} tall />
}
