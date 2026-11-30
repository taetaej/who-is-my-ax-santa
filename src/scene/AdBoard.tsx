import { useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import * as THREE from 'three'
import type { CookieState } from './Cookie'
import { emotes } from './emote'
import { game } from './game'
import { TextSign, type TextLine } from './TextSign'
import type { V3 } from './world'

// 📺 우리 팀 ReadySet 플랫폼 광고 (그냥 재미)
// - 마을 입구 전광판: 광고 4개가 5초마다 바뀐다. 앞에 5초 서 있으면 하루 한 번 "광고 시청 보상" XP
// - 하늘 비행선: Reach Caster 현수막을 달고 마을 위를 천천히 돈다

type Ad = { color: string; bg: string; lines: TextLine[] }
const head = (t: string, color: string): TextLine => ({ text: t, size: 0.1, color, weight: 700, kr: true, gap: 0.05 })
const big = (t: string): TextLine => ({ text: t, size: 0.27, color: '#ffffff', weight: 800, gap: 0.05 })
const sub = (t: string, color = '#ffffff'): TextLine => ({ text: t, size: 0.12, color, weight: 700, kr: true, gap: 0.02 })

const ADS: Ad[] = [
  { color: '#ff4fa3', bg: '#2a1240', lines: [head('AX팀이 만드는 광고 플랫폼', '#ff9fd0'), big('ReadySet'), sub('광고 준비, 다 됐나요? Ready, Set, Go! 🚀')] },
  { color: '#36d6ff', bg: '#0e2140', lines: [head('ReadySet 플랫폼', '#9fe8ff'), big('📡 Reach Caster'), sub('산타 마을까지 도달 완료 🎅')] },
  { color: '#ffcf4a', bg: '#2b2210', lines: [head('ReadySet 플랫폼', '#ffe39a'), big('💰 BudgetOpt 2.0'), sub('예산은 똑똑하게, 간식비는 넉넉하게 🍪')] },
  {
    color: '#9b7bff',
    bg: '#1c1540',
    lines: [head('ReadySet 플랫폼 · COMING SOON', '#c9b8ff'), big('🎨 Ad Curator'), sub('2027년 1월 오픈 예정 ✨', '#ffcf4a')],
  },
]

const POST = new THREE.MeshStandardMaterial({ color: '#2b2f45', roughness: 0.6, metalness: 0.4 })
const W = 2.7
const H = 1.45
const CY = 1.75

const WATCH_SECS = 5
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' })
const WATCH_KEY = 'santa-ad-watched'
function watchedToday() {
  try {
    return localStorage.getItem(WATCH_KEY) === today()
  } catch {
    return false
  }
}

export function AdBoard({ position, rotation = 0, me }: { position: V3; rotation?: number; me?: MutableRefObject<CookieState | null> }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % ADS.length), 5000)
    return () => clearInterval(t)
  }, [])
  const ad = ADS[i]

  // 📺 광고 시청 보상: 판 앞(정면 4m, 옆 1.8m 안)에 5초 서 있으면 하루 한 번
  const bar = useRef<THREE.Mesh>(null)
  const watch = useRef({ t: 0, done: watchedToday() })
  useFrame((_, dt) => {
    const s = me?.current
    const w = watch.current
    let near = false
    if (s && !w.done && game.gainXp) {
      const dx = s.x - position[0]
      const dz = s.z - position[2]
      // 판의 앞쪽(+z) 방향으로 돌려서 본다
      const lx = dx * Math.cos(rotation) - dz * Math.sin(rotation)
      const lz = dx * Math.sin(rotation) + dz * Math.cos(rotation)
      near = Math.abs(lx) < 1.8 && lz > 0.3 && lz < 4
    }
    w.t = near ? w.t + dt : 0
    if (near && w.t >= WATCH_SECS) {
      w.done = true
      w.t = 0
      try {
        localStorage.setItem(WATCH_KEY, today())
      } catch {
        /* 저장 못 해도 서버가 하루 한 번만 준다 */
      }
      game.gainXp?.('ad')
      emotes.toast?.('📺 광고 시청 보상! 끝까지 봐 주셔서 감사합니다 🙏 (ReadySet 드림)')
    }
    if (bar.current) {
      bar.current.visible = w.t > 0
      bar.current.scale.x = Math.max(0.001, Math.min(1, w.t / WATCH_SECS))
    }
  })

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* 광고 시청 게이지 (판 바로 위) */}
      <mesh ref={bar} position={[0, CY + H / 2 + 0.16, 0.01]} visible={false}>
        <planeGeometry args={[W, 0.08]} />
        <meshBasicMaterial color="#4fd17a" toneMapped={false} />
      </mesh>
      {[-1.1, 1.1].map((x) => (
        <mesh key={x} position={[x, (CY - H / 2) / 2, -0.06]} material={POST} castShadow>
          <cylinderGeometry args={[0.07, 0.07, CY - H / 2, 8]} />
        </mesh>
      ))}
      {/* 네온 테두리: 광고마다 색이 바뀐다 */}
      <mesh position={[0, CY, -0.05]}>
        <boxGeometry args={[W + 0.14, H + 0.14, 0.06]} />
        <meshBasicMaterial color={ad.color} toneMapped={false} />
      </mesh>
      <mesh position={[0, CY, -0.09]} material={POST}>
        <boxGeometry args={[W + 0.2, H + 0.2, 0.04]} />
      </mesh>
      <TextSign lines={ad.lines} w={W} h={H} position={[0, CY, 0]} bg={ad.bg} radius={0.05} glow />
      {/* 아래 작은 점: 지금 몇 번째 광고인지 */}
      {ADS.map((a, k) => (
        <mesh key={k} position={[(k - (ADS.length - 1) / 2) * 0.16, CY - H / 2 - 0.16, 0]}>
          <circleGeometry args={[0.04, 12]} />
          <meshBasicMaterial color={k === i ? a.color : '#555a75'} toneMapped={false} />
        </mesh>
      ))}
    </group>
  )
}

/** 🎈 Reach Caster 비행선: 마을 위를 천천히 돌며 현수막을 끈다 */
const BLIMP = new THREE.MeshStandardMaterial({ color: '#e9ecff', roughness: 0.45, metalness: 0.15 })
const BLIMP_DARK = new THREE.MeshStandardMaterial({ color: '#36d6ff', roughness: 0.4, emissive: '#0a4a66', emissiveIntensity: 0.6 })
const ROPE = new THREE.MeshBasicMaterial({ color: '#8b93b8' })
const SKY_R = 21
const SKY_Y = 12.5
const SKY_SPEED = 0.045 // 한 바퀴 약 2분 20초
const BANNER: TextLine[] = [{ text: '📡 Reach Caster · 산타 마을 전체에 도달 중 🎅', size: 0.42, color: '#ffffff', weight: 800, kr: true }]
const BANNER_W = 7.5
const BANNER_H = 1.1

export function Airship() {
  const g = useRef<THREE.Group>(null)
  const prop = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const a = t * SKY_SPEED
    if (g.current) {
      g.current.position.set(Math.cos(a) * SKY_R, SKY_Y + Math.sin(t * 0.5) * 0.3, Math.sin(a) * SKY_R)
      // 앞(+x)이 도는 방향을 본다
      g.current.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a))
    }
    if (prop.current) prop.current.rotation.x = t * 12
  })
  return (
    <group ref={g}>
      {/* 몸통 */}
      <mesh scale={[3, 1, 1]} material={BLIMP}>
        <sphereGeometry args={[1, 24, 16]} />
      </mesh>
      <mesh scale={[3.01, 0.22, 1.01]} position={[0, 0, 0]} material={BLIMP_DARK}>
        <sphereGeometry args={[1, 24, 8]} />
      </mesh>
      {/* 꼬리 날개 */}
      {[0, Math.PI / 2, Math.PI, -Math.PI / 2].map((r) => (
        <group key={r} position={[-2.6, 0, 0]} rotation={[r, 0, 0]}>
          <mesh position={[0, 0.75, 0]} material={BLIMP_DARK}>
            <boxGeometry args={[0.9, 0.7, 0.06]} />
          </mesh>
        </group>
      ))}
      {/* 곤돌라 + 프로펠러 */}
      <mesh position={[0.3, -1.05, 0]} material={BLIMP_DARK}>
        <boxGeometry args={[1.1, 0.35, 0.5]} />
      </mesh>
      <mesh ref={prop} position={[-0.35, -1.05, 0]} material={ROPE}>
        <boxGeometry args={[0.04, 0.6, 0.08]} />
      </mesh>
      {/* 옆구리 글씨 (양쪽) */}
      <TextSign lines={[{ text: 'ReadySet', size: 0.34, color: '#1f2350', weight: 900 }]} w={3} h={0.6} position={[0.2, 0.25, 1.005]} />
      <TextSign lines={[{ text: 'ReadySet', size: 0.34, color: '#1f2350', weight: 900 }]} w={3} h={0.6} position={[0.2, 0.25, -1.005]} rotation={[0, Math.PI, 0]} />
      {/* 끌고 가는 현수막 (양쪽에서 읽힌다) */}
      <group position={[-3 - 0.8 - BANNER_W / 2, -0.4, 0]}>
        <mesh position={[BANNER_W / 2 + 0.4, 0.3, 0]} rotation={[0, 0, -0.35]} material={ROPE}>
          <boxGeometry args={[1.0, 0.02, 0.02]} />
        </mesh>
        <mesh position={[BANNER_W / 2 + 0.4, -0.3, 0]} rotation={[0, 0, 0.35]} material={ROPE}>
          <boxGeometry args={[1.0, 0.02, 0.02]} />
        </mesh>
        <TextSign lines={BANNER} w={BANNER_W} h={BANNER_H} position={[0, 0, 0.01]} bg="#0e2140" radius={0.08} glow />
        <TextSign lines={BANNER} w={BANNER_W} h={BANNER_H} position={[0, 0, -0.01]} rotation={[0, Math.PI, 0]} bg="#0e2140" radius={0.08} glow />
      </group>
    </group>
  )
}
