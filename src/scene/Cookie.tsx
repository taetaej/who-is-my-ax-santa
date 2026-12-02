import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type MutableRefObject, type RefObject } from 'react'
import * as THREE from 'three'
import { DOUGHS, cleanLook, defaultLook, type Look } from '../look'
import { rng } from './materials'
import type { EmoteOut } from './emote'
import { Sled } from './SledHill'
import { inCarol, sledTilt } from './world'

// 진저브레드 쿠키 주민. 모델이 정적이라 걷기·인사는 코드로 팔다리를 흔들어 표현한다 (PRD 1.6).

/** 매 프레임 바깥(Player 등)에서 바꾸는 상태. 리렌더 없이 ref 로 읽는다. */
export type CookieState = {
  x: number
  z: number
  y: number // 점프 높이
  rot: number // 바라보는 방향 (Y 회전)
  speed: number // 0 이면 서 있음
  waveUntil: number // 이 시각(초)까지 손 흔들기
  say: string | null
  pose: Pose
  cup: boolean // 핫초코를 들고 있는지
  emote: EmoteOut | null // 💬 내가 보낸 반응 (실시간으로 보낸다)
  pop: { icon: string; n: number } | null // 머리 위에 떠오르는 이모지 (n 이 바뀔 때마다)
  hp: number // ⚔️ 체력 (100 이면 체력바를 숨긴다)
  ball: number // ⛄ 굴리고 있는 눈덩이 반지름 (0 이면 없음)
  lv: number // ⭐ 레벨 (이름표에 붙는다)
  crouch: boolean // 🙇 X 를 누르고 있는 동안 몸을 낮춘다 (눈덩이 피하기)
}

export type Pose = 'stand' | 'sit' | 'lie' | 'sled' | 'ko'

export const newCookieState = (x = 0, z = 0, rot = 0): CookieState => ({ x, z, y: 0, rot, speed: 0, waveUntil: 0, say: null, pose: 'stand', cup: false, emote: null, pop: null, hp: 100, ball: 0, lv: 1, crouch: false })
/** 머리 위에 이모지를 띄운다 */
export const popOn = (s: CookieState, icon: string) => void (s.pop = { icon, n: (s.pop?.n ?? 0) + 1 })

const ICING = new THREE.MeshStandardMaterial({ color: '#fffaf2', roughness: 0.4 })
const CHOCO = new THREE.MeshStandardMaterial({ color: '#3a1d0e', roughness: 0.5 })
const MUG = new THREE.MeshStandardMaterial({ color: '#f6efe4', roughness: 0.4 })
const COCOA = new THREE.MeshStandardMaterial({ color: '#5a2e15', roughness: 0.3 })
const PALETTE = ['#c62a24', '#2e7d4f', '#2f62b0', '#e0a21a', '#7a3fb0', '#e06a9a', '#1f8a8a']
const mats = new Map<string, THREE.MeshStandardMaterial>()
const paint = (c: string, roughness = 0.75) => {
  const key = `${c}/${roughness}`
  if (!mats.has(key)) mats.set(key, new THREE.MeshStandardMaterial({ color: c, roughness }))
  return mats.get(key)!
}
const GOLD = new THREE.MeshStandardMaterial({ color: '#e8b53a', roughness: 0.25, metalness: 0.7 })
const ANTLER = new THREE.MeshStandardMaterial({ color: '#7a5233', roughness: 0.8 })
const NOSE = new THREE.MeshStandardMaterial({ color: '#ff3b2a', emissive: '#ff2a1a', emissiveIntensity: 1.6, toneMapped: false })
const LENS = new THREE.MeshStandardMaterial({ color: '#1d1d22', roughness: 0.3, metalness: 0.4 })
const HEART = new THREE.MeshStandardMaterial({ color: '#e0324a', roughness: 0.35 })
const CANDY = new THREE.MeshStandardMaterial({ color: '#d8252f', roughness: 0.35 })
const PINK = new THREE.MeshStandardMaterial({ color: '#f2a0a8', roughness: 0.6 })
// 🔓 레벨 꾸미기 재질
const SANTA_RED = new THREE.MeshStandardMaterial({ color: '#c62a24', roughness: 0.7 })
const TUX = new THREE.MeshStandardMaterial({ color: '#22202e', roughness: 0.55 })
const BELT = new THREE.MeshStandardMaterial({ color: '#1c1a24', roughness: 0.5 })
const BOLT = new THREE.MeshStandardMaterial({ color: '#ffd23f', roughness: 0.55 })
const BOLT_TIP = new THREE.MeshStandardMaterial({ color: '#2a2230', roughness: 0.6 })
const GLASS = new THREE.MeshStandardMaterial({ color: '#cfe9ff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false })
const WING = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, emissive: '#dfe8ff', emissiveIntensity: 0.25 })
const METAL = new THREE.MeshStandardMaterial({ color: '#c9ced9', roughness: 0.3, metalness: 0.8 })
const FLAME = new THREE.MeshStandardMaterial({ color: '#ffd27a', emissive: '#ff7a1a', emissiveIntensity: 2.5, toneMapped: false })
const BLUSH = new THREE.MeshStandardMaterial({ color: '#f07f86', roughness: 0.7, transparent: true, opacity: 0.85 })
const FRECKLE = new THREE.MeshStandardMaterial({ color: '#7a3d1c', roughness: 0.7 })
const SHINE = new THREE.MeshBasicMaterial({ color: '#ffffff' })
const MOUTH_IN = new THREE.MeshStandardMaterial({ color: '#5a1f1c', roughness: 0.6, side: THREE.DoubleSide })
// ✨ 새 꾸미기 재질
const SHADE = new THREE.MeshStandardMaterial({ color: '#111018', roughness: 0.15, metalness: 0.6 })
const GOGGLE = new THREE.MeshStandardMaterial({ color: '#ff9a3c', roughness: 0.1, metalness: 0.3, emissive: '#ff6a00', emissiveIntensity: 0.25 })
const STRAP = new THREE.MeshStandardMaterial({ color: '#25233a', roughness: 0.7 })
const HALO = new THREE.MeshStandardMaterial({ color: '#fff3b0', emissive: '#ffd84a', emissiveIntensity: 2.2, toneMapped: false })
const DIAMOND = new THREE.MeshStandardMaterial({ color: '#d6f1ff', roughness: 0.12, metalness: 0.35, emissive: '#9fd8ff', emissiveIntensity: 0.18 })
const COSMIC = new THREE.MeshStandardMaterial({ color: '#3a3c78', roughness: 0.35, metalness: 0.3, emissive: '#2a1a6a', emissiveIntensity: 0.35 })
const GOLD_DOUGH = new THREE.MeshStandardMaterial({ color: '#e6b422', roughness: 0.3, metalness: 0.55 })
// 🔓 Lv.9~13 꾸미기 재질
const GUM = new THREE.MeshStandardMaterial({ color: '#ff8fc4', roughness: 0.25, transparent: true, opacity: 0.92 })
const DENIM = new THREE.MeshStandardMaterial({ color: '#4166a8', roughness: 0.85 })
const QUILT = new THREE.MeshStandardMaterial({ color: '#1d1b24', roughness: 0.35 })
const QUILT_LINE = new THREE.MeshStandardMaterial({ color: '#4a4658', roughness: 0.4 })
/** 특별한 반죽은 반짝이는 재질 */
const SPECIAL_DOUGH: Partial<Record<Look['dough'], THREE.Material>> = { diamond: DIAMOND, cosmic: COSMIC, gold: GOLD_DOUGH }

// 몸 비율: 큰 머리 + 짧고 통통한 몸 (2.5등신 쯤)
const BODY_Y = 0.33
const BODY_R = 0.2
const BODY_Z = 0.72 // 쿠키라 앞뒤로 납작
const NECK_Y = 0.52
const HEAD_Y = 0.75
const HEAD_R = 0.25
const [HEAD_SX, HEAD_SY, HEAD_SZ] = [1.05, 0.93, 0.75]
const HAT_SCALE: [number, number, number] = [1.5, 1.42, 1.5] // 예전 머리(반지름 0.17)에 맞춘 모자를 지금 머리에 맞게

const ell = (x: number, y: number, rx: number, ry: number, rz: number) => rz * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2 - (y / ry) ** 2))
/** 몸 앞면의 z (장식을 겉에 붙이려고) */
const onBody = (x: number, dy: number) => ell(x, dy, BODY_R, BODY_R * 0.95, BODY_R * BODY_Z) - 0.004
/** 머리 앞면의 z */
const onHead = (x: number, y: number) => ell(x, y, HEAD_R * HEAD_SX, HEAD_R * HEAD_SY, HEAD_R * HEAD_SZ) - 0.004

type FaceLook = Pick<Look, 'eyes' | 'mouth' | 'cheek' | 'hat' | 'extra'>

/** 🫧 풍선껌: 천천히 부풀었다가 톡 터지고 다시 */
function GumBubble({ y, z }: { y: number; z: number }) {
  const m = useRef<THREE.Mesh>(null)
  const off = useMemo(() => Math.random() * 4, [])
  useFrame(({ clock }) => {
    if (!m.current) return
    const k = ((clock.elapsedTime + off) % 4) / 4 // 0..1
    const r = k < 0.85 ? 0.015 + (k / 0.85) * 0.075 : 0.012 // 부풀다가 → 톡
    m.current.scale.setScalar(r)
    m.current.position.z = z + r * 0.85
  })
  return (
    <mesh ref={m} position={[0, y, z]} material={GUM}>
      <sphereGeometry args={[1, 16, 12]} />
    </mesh>
  )
}

/** 😍 작은 하트 (하트 눈·볼 스티커) */
function MiniHeart({ size = 1, material = HEART }: { size?: number; material?: THREE.Material }) {
  return (
    <group scale={[size, size, size * 0.45]}>
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * 0.016, 0.01, 0]} material={material}>
          <sphereGeometry args={[0.021, 10, 8]} />
        </mesh>
      ))}
      <mesh position={[0, -0.01, 0]} rotation={[0, 0, Math.PI / 4]} material={material}>
        <boxGeometry args={[0.033, 0.033, 0.03]} />
      </mesh>
    </group>
  )
}

/** 얼굴: 눈·입·볼 (+ 루돌프 코, 안경) */
function Face({ look }: { look: FaceLook }) {
  const EX = 0.085
  const EY = 0.035
  const eye = (side: -1 | 1) => {
    const x = side * EX
    const z = onHead(x, EY)
    const kind = look.eyes === 'wink' ? (side === 1 ? 'happy' : 'sparkle') : look.eyes
    if (kind === 'heart')
      return (
        <group key={side} position={[x, EY, z + 0.004]}>
          <MiniHeart size={1.25} />
        </group>
      )
    if (kind === 'happy' || kind === 'sleepy')
      // ^ (웃는 눈) / ‿ (졸린 눈)
      return (
        <mesh key={side} position={[x, EY - (kind === 'sleepy' ? 0.01 : 0), z]} rotation={[0, 0, kind === 'sleepy' ? Math.PI : 0]} material={CHOCO}>
          <torusGeometry args={[0.028, 0.009, 6, 14, Math.PI]} />
        </mesh>
      )
    const r = kind === 'sparkle' ? 0.038 : 0.03
    return (
      <group key={side} position={[x, EY, z]}>
        <mesh scale={[1, 1.12, 0.45]} material={CHOCO}>
          <sphereGeometry args={[r, 14, 12]} />
        </mesh>
        <mesh position={[r * 0.35, r * 0.4, r * 0.4]} material={SHINE}>
          <sphereGeometry args={[kind === 'sparkle' ? 0.013 : 0.008, 8, 6]} />
        </mesh>
        {kind === 'sparkle' && (
          <mesh position={[-r * 0.35, -r * 0.35, r * 0.4]} material={SHINE}>
            <sphereGeometry args={[0.006, 6, 5]} />
          </mesh>
        )}
      </group>
    )
  }
  const MY = -0.065
  const mz = onHead(0, MY)
  return (
    <group>
      {eye(-1)}
      {eye(1)}
      {look.mouth === 'smile' && (
        <mesh position={[0, MY + 0.025, mz]} rotation={[0, 0, Math.PI]} material={ICING}>
          <torusGeometry args={[0.045, 0.011, 6, 16, Math.PI]} />
        </mesh>
      )}
      {look.mouth === 'open' && (
        <group position={[0, MY + 0.012, mz + 0.002]}>
          <mesh material={MOUTH_IN}>
            <circleGeometry args={[0.042, 16, Math.PI, Math.PI]} />
          </mesh>
          <mesh position={[0, -0.022, 0.001]} scale={[1, 0.5, 1]} material={PINK}>
            <circleGeometry args={[0.022, 12]} />
          </mesh>
        </group>
      )}
      {look.mouth === 'cat' &&
        [-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * 0.022, MY + 0.012, mz]} rotation={[0, 0, Math.PI]} material={ICING}>
            <torusGeometry args={[0.022, 0.009, 6, 12, Math.PI]} />
          </mesh>
        ))}
      {look.mouth === 'gum' && (
        <>
          <mesh position={[0, MY, mz]} material={ICING}>
            <torusGeometry args={[0.016, 0.008, 6, 14]} />
          </mesh>
          <GumBubble y={MY} z={mz} />
        </>
      )}
      {look.mouth === 'tongue' && (
        <>
          <mesh position={[0, MY + 0.025, mz]} rotation={[0, 0, Math.PI]} material={ICING}>
            <torusGeometry args={[0.045, 0.011, 6, 16, Math.PI]} />
          </mesh>
          <mesh position={[0.012, MY - 0.03, mz + 0.006]} scale={[0.9, 1.25, 0.45]} material={PINK}>
            <sphereGeometry args={[0.02, 12, 10]} />
          </mesh>
        </>
      )}
      {look.mouth === 'o' && (
        <mesh position={[0, MY, mz]} material={ICING}>
          <torusGeometry args={[0.02, 0.009, 6, 14]} />
        </mesh>
      )}
      {look.cheek === 'pink' &&
        [-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * 0.15, -0.025, onHead(sx * 0.15, -0.025)]} scale={[1.3, 0.8, 0.25]} material={BLUSH}>
            <sphereGeometry args={[0.03, 12, 8]} />
          </mesh>
        ))}
      {look.cheek === 'sticker' && (
        <>
          <mesh position={[0.15, -0.025, onHead(0.15, -0.025) + 0.006]} rotation={[0, 0.5, Math.PI / 4]} scale={[1, 1, 0.3]} material={GOLD}>
            <octahedronGeometry args={[0.028, 0]} />
          </mesh>
          <group position={[-0.15, -0.025, onHead(-0.15, -0.025) + 0.004]} rotation={[0, -0.5, 0]}>
            <MiniHeart size={0.75} material={PINK} />
          </group>
        </>
      )}
      {look.cheek === 'freckle' &&
        [-1, 1].flatMap((sx) =>
          [
            [0.13, -0.02],
            [0.16, -0.035],
            [0.145, -0.05],
          ].map(([x, y]) => (
            <mesh key={`${sx}${x}`} position={[sx * x, y, onHead(sx * x, y)]} material={FRECKLE}>
              <sphereGeometry args={[0.007, 6, 5]} />
            </mesh>
          )),
        )}
      {look.hat === 'antlers' && (
        // 루돌프 코
        <mesh position={[0, -0.015, onHead(0, -0.015) + 0.012]} material={NOSE}>
          <sphereGeometry args={[0.032, 12, 10]} />
        </mesh>
      )}
      {look.extra === 'shades' && (
        // 🕶️ 선글라스: 까만 렌즈
        <group position={[0, EY, onHead(EX, EY) + 0.014]}>
          {[-EX, EX].map((x) => (
            <mesh key={x} position={[x, 0, 0]} scale={[1.15, 0.85, 0.35]} material={SHADE}>
              <sphereGeometry args={[0.052, 14, 10]} />
            </mesh>
          ))}
          <mesh position={[0, 0.012, 0.006]} material={SHADE}>
            <boxGeometry args={[0.07, 0.012, 0.01]} />
          </mesh>
        </group>
      )}
      {look.extra === 'goggles' && (
        // 🥽 스키 고글: 머리를 감는 끈 + 주황 렌즈
        <group position={[0, EY + 0.01, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} scale={[HEAD_SX * 1.01, HEAD_SZ * 1.04, 1]} material={STRAP}>
            <torusGeometry args={[HEAD_R, 0.018, 6, 28]} />
          </mesh>
          <mesh position={[0, 0, onHead(0, EY) + 0.02]} scale={[1, 0.55, 0.35]} material={GOGGLE}>
            <sphereGeometry args={[0.13, 18, 12]} />
          </mesh>
        </group>
      )}
      {look.extra === 'glasses' && (
        <group position={[0, EY, onHead(EX, EY) + 0.012]}>
          {[-EX, EX].map((x) => (
            <mesh key={x} position={[x, 0, 0]} material={LENS}>
              <torusGeometry args={[0.05, 0.008, 6, 18]} />
            </mesh>
          ))}
          <mesh position={[0, 0, 0.01]} material={LENS}>
            <boxGeometry args={[0.04, 0.009, 0.009]} />
          </mesh>
        </group>
      )}
    </group>
  )
}

export function Cookie({
  state,
  seed,
  name,
  me = false,
  dim = false,
  look: custom,
}: {
  state: MutableRefObject<CookieState>
  seed: number
  name?: string
  me?: boolean
  dim?: boolean
  look?: Look | null // 꾸민 모습. 없으면 번호로 정해지는 기본 모습
}) {
  const root = useRef<THREE.Group>(null)
  const body = useRef<THREE.Group>(null)
  const posed = useRef<THREE.Group>(null)
  const cup = useRef<THREE.Group>(null)
  const legL = useRef<THREE.Group>(null)
  const legR = useRef<THREE.Group>(null)
  const armL = useRef<THREE.Group>(null)
  const armR = useRef<THREE.Group>(null)
  const bubble = useRef<HTMLDivElement>(null)
  const tag = useRef<HTMLDivElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  const popSeen = useRef(state.current.pop?.n ?? 0)
  const sled = useRef<THREE.Group>(null)
  const hpBar = useRef<HTMLDivElement>(null)
  const dizzy = useRef<THREE.Group>(null)
  const ballMesh = useRef<THREE.Mesh>(null)
  const ballSpin = useRef({ x: state.current.x, z: state.current.z, a: 0 })
  const phase = useRef(0)
  const squat = useRef(0)

  const lookKey = custom ? JSON.stringify(custom) : ''
  const look = useMemo(() => {
    const r = rng(seed + 3)
    // 다른 사람 모습은 실시간(예전 화면 포함)으로도 오니 한 번 더 정리한다
    const l = custom ? cleanLook(custom, seed) : defaultLook(seed)
    return {
      ...l,
      dough: SPECIAL_DOUGH[l.dough] ?? paint(DOUGHS[l.dough].color, 0.8),
      scarf: paint(l.scarf),
      hatMat: l.hat === 'santa' ? paint('#c62a24') : paint(l.hatColor),
      buttons: [0, 1, 2].map(() => paint(PALETTE[Math.floor(r() * PALETTE.length)], 0.35)),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed, lookKey])

  useFrame(({ clock, camera }, dt) => {
    const s = state.current
    const g = root.current
    if (!g) return
    // 카메라가 아주 가까우면(클로즈업 시점) 이름표가 화면을 가려서 숨긴다
    if (tag.current) {
      const near = camera.position.distanceTo(g.position) < 5.6
      tag.current.style.opacity = near ? '0' : '1'
      const text = `${s.lv > 1 ? `Lv.${s.lv} ` : ''}${me ? `${name} (나)` : name}`
      if (tag.current.textContent !== text) tag.current.textContent = text
    }
    if (hpBar.current) {
      const show = s.hp < 100
      hpBar.current.style.display = show ? 'block' : 'none'
      if (show) {
        const fill = hpBar.current.firstElementChild as HTMLElement
        fill.style.width = `${Math.max(0, s.hp)}%`
        fill.style.background = s.hp > 50 ? '#4fd17a' : s.hp > 25 ? '#ffc24a' : '#ff5a4a'
      }
    }
    g.position.set(s.x, s.y, s.z)
    // 회전은 가장 짧은 쪽으로 부드럽게
    let diff = s.rot - g.rotation.y
    diff = Math.atan2(Math.sin(diff), Math.cos(diff))
    g.rotation.y += diff * Math.min(1, dt * 12)

    const t = clock.elapsedTime
    const moving = s.speed > 0.05
    phase.current += dt * (moving ? 6 + s.speed * 2.2 : 0)
    const p = phase.current
    const swing = moving ? Math.sin(p) * 0.7 : 0
    legL.current!.rotation.x = swing
    legR.current!.rotation.x = -swing
    // 팔은 쿠키답게 옆으로 벌린 채 앞뒤로 흔든다
    armL.current!.rotation.x = -swing * 0.8
    armR.current!.rotation.x = swing * 0.8
    const waving = t < s.waveUntil
    armR.current!.rotation.z = waving ? 2.6 + Math.sin(t * 16) * 0.35 : 1.05
    armL.current!.rotation.z = -1.05
    legL.current!.rotation.z = 0
    legR.current!.rotation.z = 0
    // 걸을 때 통통 + 뒤뚱, 서 있을 땐 숨쉬기
    body.current!.position.y = moving ? Math.abs(Math.sin(p)) * 0.06 : Math.sin(t * 2 + seed) * 0.01
    body.current!.rotation.z = moving ? Math.sin(p) * 0.08 : 0
    // 캐롤 무대 앞에 서 있으면 음악에 맞춰 흔들흔들
    const groove = !moving && s.pose !== 'lie' && inCarol(s.x, s.z)
    if (groove) {
      const beat = t * 4.2 + seed
      body.current!.rotation.z = Math.sin(beat) * 0.13
      body.current!.position.y = Math.abs(Math.sin(beat)) * 0.05
      if (t >= s.waveUntil) armR.current!.rotation.z = 1.05 + Math.max(0, Math.sin(beat)) * 0.9
      armL.current!.rotation.z = -1.05 - Math.max(0, -Math.sin(beat)) * 0.9
    }

    // 자세: 앉기(모닥불), 눕기(눈밭 — 스노우엔젤)
    const pg = posed.current!
    if (s.pose === 'sit') {
      pg.position.set(0, 0.05, 0)
      pg.rotation.x = 0
      legL.current!.rotation.x = -1.35
      legR.current!.rotation.x = -1.25
      armL.current!.rotation.x = -0.5
      armR.current!.rotation.x = waving ? 0 : -0.5
      armL.current!.rotation.z = -0.5
      if (!waving) armR.current!.rotation.z = 0.5
      if (groove) {
        // 불가에 앉아서 박수 치듯 리듬
        const beat = t * 4.2 + seed
        armL.current!.rotation.x = -0.9 + Math.sin(beat) * 0.35
        if (!waving) armR.current!.rotation.x = -0.9 + Math.sin(beat) * 0.35
        armL.current!.rotation.z = -0.25 - Math.max(0, Math.sin(beat * 2)) * 0.2
        if (!waving) armR.current!.rotation.z = 0.25 + Math.max(0, Math.sin(beat * 2)) * 0.2
      }
    } else if (s.pose === 'ko') {
      // 😵 기절: 대자로 뻗어서 꼼짝 안 함 (머리 위로 별이 돈다)
      pg.position.set(0, 0.1, 0.25)
      pg.rotation.x = -Math.PI / 2
      armL.current!.rotation.z = -1.7
      armR.current!.rotation.z = 1.7
      legL.current!.rotation.z = -0.35
      legR.current!.rotation.z = 0.35
      body.current!.position.y = 0
      body.current!.rotation.z = Math.sin(t * 2) * 0.04
    } else if (s.pose === 'lie') {
      pg.position.set(0, 0.1, 0.25)
      pg.rotation.x = -Math.PI / 2
      const flap = (Math.sin(t * 3 + seed) + 1) / 2 // 팔다리를 쓸었다 모았다
      armL.current!.rotation.z = -(1.0 + flap * 1.5)
      armR.current!.rotation.z = 1.0 + flap * 1.5
      legL.current!.rotation.z = -flap * 0.45
      legR.current!.rotation.z = flap * 0.45
      body.current!.position.y = 0
    } else if (s.pose === 'sled') {
      // 🛷 썰매에 앉아 다리는 앞으로, 두 팔은 만세
      pg.position.set(0, 0.02, 0)
      pg.rotation.x = sledTilt(s.x, s.z)
      legL.current!.rotation.x = -1.45
      legR.current!.rotation.x = -1.4
      armL.current!.rotation.x = 0
      armR.current!.rotation.x = 0
      armL.current!.rotation.z = -2.5 - Math.sin(t * 9 + seed) * 0.25
      armR.current!.rotation.z = 2.5 + Math.sin(t * 9 + seed + 1) * 0.25
      body.current!.position.y = Math.abs(Math.sin(t * 14)) * 0.015
      body.current!.rotation.z = 0
    } else {
      pg.position.set(0, 0, 0)
      pg.rotation.x = 0
    }
    // 🙇 웅크리기: 납작하게 몸을 낮추고 무릎을 굽힌다 (서 있을 때만, 부드럽게)
    const sq = (squat.current += ((s.crouch && s.pose === 'stand' ? 1 : 0) - squat.current) * Math.min(1, dt * 14))
    pg.scale.set(1 + sq * 0.12, 1 - sq * 0.42, 1 + sq * 0.12)
    if (sq > 0.01) {
      legL.current!.rotation.x -= sq * 0.9
      legR.current!.rotation.x -= sq * 0.9
      armL.current!.rotation.z = -1.05 + sq * 0.55 // 팔로 머리를 감싸듯
      if (!waving) armR.current!.rotation.z = 1.05 - sq * 0.55
    }
    if (sled.current) sled.current.visible = s.pose === 'sled'
    if (dizzy.current) {
      dizzy.current.visible = s.pose === 'ko'
      if (s.pose === 'ko') dizzy.current.rotation.y = t * 3
    }
    // ⛄ 굴리는 눈덩이: 몸 앞쪽 땅 위, 움직인 만큼 굴러간다
    const bm = ballMesh.current
    if (bm) {
      bm.visible = s.ball > 0
      if (s.ball > 0) {
        const sp = ballSpin.current
        sp.a += Math.hypot(s.x - sp.x, s.z - sp.z) / s.ball
        bm.scale.setScalar(s.ball)
        bm.position.set(0, s.ball - s.y, 0.28 + s.ball)
        bm.rotation.x = sp.a
      }
      ballSpin.current.x = s.x
      ballSpin.current.z = s.z
    }
    if (cup.current) cup.current.visible = s.cup && s.pose !== 'lie' && s.pose !== 'sled'
    // 💬 반응 이모지: 새 값이 오면 애니메이션을 처음부터
    if (pop.current && s.pop && s.pop.n !== popSeen.current) {
      popSeen.current = s.pop.n
      const el = pop.current
      el.textContent = s.pop.icon
      el.classList.remove('go')
      void el.offsetWidth
      el.classList.add('go')
    }

    if (bubble.current) {
      bubble.current.style.opacity = s.say ? '1' : '0'
      if (s.say && bubble.current.textContent !== s.say) bubble.current.textContent = s.say
    }
  })

  return (
    <group ref={root}>
      {/* ⛄ 굴리는 눈덩이 */}
      <mesh ref={ballMesh} visible={false} castShadow receiveShadow>
        <sphereGeometry args={[1, 18, 12]} />
        <meshStandardMaterial color="#fbfdff" roughness={0.85} />
      </mesh>
      {/* 😵 기절했을 때 머리 위를 도는 별 */}
      <group ref={dizzy} position={[0, 0.45, -0.55]} visible={false}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[Math.cos((i / 3) * Math.PI * 2) * 0.28, 0, Math.sin((i / 3) * Math.PI * 2) * 0.28]} material={GOLD}>
            <octahedronGeometry args={[0.06, 0]} />
          </mesh>
        ))}
      </group>
      {look.aura !== 'none' && <Aura kind={look.aura} seed={seed} />}
      <group ref={posed}>
      <group ref={sled} position={[0, -0.02, -0.05]} visible={false}>
        <Sled />
      </group>
      <group ref={body}>
        {/* 다리 (엉덩이 축): 짧고 통통하게 */}
        {[
          [legL, -0.095],
          [legR, 0.095],
        ].map(([ref, x]) => (
          <group key={x as number} ref={ref as RefObject<THREE.Group>} position={[x as number, 0.2, 0]}>
            <mesh position={[0, -0.08, 0]} material={look.dough} scale={[1, 1, 0.75]} castShadow>
              <capsuleGeometry args={[0.085, 0.05, 6, 12]} />
            </mesh>
            {look.outfit === 'overalls' && (
              <mesh position={[0, -0.05, 0]} material={DENIM} scale={[1, 1, 0.78]}>
                <capsuleGeometry args={[0.092, 0.04, 6, 12]} />
              </mesh>
            )}
            <mesh position={[0, -0.12, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.6]} material={ICING}>
              <torusGeometry args={[0.078, 0.012, 6, 16, Math.PI]} />
            </mesh>
          </group>
        ))}
        {/* 몸통: 동글 통통 */}
        <mesh position={[0, BODY_Y, 0]} material={look.dough} scale={[1, 0.95, BODY_Z]} castShadow>
          <sphereGeometry args={[BODY_R, 22, 18]} />
        </mesh>
        {look.deco === 'buttons' && look.outfit === 'none' &&
          [0.07, -0.01, -0.09].map((dy, i) => (
            <mesh key={i} position={[0, BODY_Y + dy, onBody(0, dy)]} scale={[1, 1, 0.6]} material={look.buttons[i]}>
              <sphereGeometry args={[0.03, 10, 8]} />
            </mesh>
          ))}
        {look.deco === 'heart' && look.outfit === 'none' && (
          <group position={[0, BODY_Y + 0.01, onBody(0, 0.01)]} scale={[1, 1, 0.45]}>
            {[-1, 1].map((sx) => (
              <mesh key={sx} position={[sx * 0.028, 0.018, 0]} material={HEART}>
                <sphereGeometry args={[0.036, 12, 10]} />
              </mesh>
            ))}
            <mesh position={[0, -0.02, 0]} rotation={[0, 0, Math.PI / 4]} material={HEART}>
              <boxGeometry args={[0.058, 0.058, 0.05]} />
            </mesh>
          </group>
        )}
        {look.deco === 'star' && look.outfit === 'none' && (
          <mesh position={[0, BODY_Y + 0.01, onBody(0, 0.01)]} rotation={[0, 0, Math.PI / 4]} scale={[1, 1, 0.35]} material={GOLD}>
            <octahedronGeometry args={[0.05, 0]} />
          </mesh>
        )}
        {/* 👕 옷 (Lv 로 열림): 몸통을 살짝 크게 감싼다 */}
        {look.outfit !== 'none' && (
          <group position={[0, BODY_Y, 0]}>
            {look.outfit !== 'overalls' && (
              <mesh
                material={look.outfit === 'santa' ? SANTA_RED : look.outfit === 'tux' ? TUX : look.scarf}
                scale={look.outfit === 'padding' ? [1.14, 1.0, BODY_Z * 1.16] : [1.06, 0.97, BODY_Z * 1.07]}
                castShadow
              >
                <sphereGeometry args={[BODY_R, 22, 18]} />
              </mesh>
            )}
            {look.outfit === 'overalls' && (
              <>
                {/* 👖 멜빵바지: 배 아래 청바지 + 가슴판 + 어깨끈 + 금 단추 */}
                <mesh scale={[1.07, 0.97, BODY_Z * 1.08]} material={DENIM} castShadow>
                  <sphereGeometry args={[BODY_R, 22, 12, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52]} />
                </mesh>
                <mesh position={[0, 0.045, onBody(0, 0.045) + 0.006]} rotation={[-0.25, 0, 0]} material={DENIM}>
                  <boxGeometry args={[0.15, 0.12, 0.02]} />
                </mesh>
                {[-1, 1].map((sx) => (
                  <group key={sx}>
                    <mesh position={[sx * 0.06, 0.135, onBody(sx * 0.06, 0.135) - 0.005]} rotation={[-0.75, 0, 0]} material={DENIM}>
                      <boxGeometry args={[0.028, 0.11, 0.014]} />
                    </mesh>
                    <mesh position={[sx * 0.058, 0.095, onBody(sx * 0.058, 0.095) + 0.012]} material={GOLD}>
                      <sphereGeometry args={[0.013, 8, 6]} />
                    </mesh>
                  </group>
                ))}
                <mesh position={[0, 0.03, onBody(0, 0.03) + 0.02]} scale={[1, 1, 0.3]} material={paint('#2f4f86')}>
                  <boxGeometry args={[0.07, 0.04, 0.02]} />
                </mesh>
              </>
            )}
            {look.outfit === 'varsity' && (
              <>
                {/* 🧥 야구 점퍼: 흰 시보리(허리·목) + 가슴 패치 + 흰 단추 */}
                <mesh position={[0, -0.15, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, BODY_Z * 1.08, 1]} material={ICING}>
                  <torusGeometry args={[BODY_R * 0.8, 0.03, 8, 24]} />
                </mesh>
                <mesh position={[0, 0.15, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, BODY_Z * 1.1, 1]} material={ICING}>
                  <torusGeometry args={[BODY_R * 0.62, 0.022, 8, 22]} />
                </mesh>
                <mesh position={[-0.075, 0.05, onBody(-0.075, 0.05) + 0.012]} rotation={[0, -0.35, 0]} material={ICING}>
                  <boxGeometry args={[0.055, 0.065, 0.012]} />
                </mesh>
                <mesh position={[-0.075, 0.05, onBody(-0.075, 0.05) + 0.02]} rotation={[0, -0.35, 0]} material={GOLD}>
                  <boxGeometry args={[0.02, 0.045, 0.006]} />
                </mesh>
                {[0.07, 0.0, -0.07].map((y) => (
                  <mesh key={y} position={[0.02, y, onBody(0.02, y) + 0.014]} material={ICING}>
                    <sphereGeometry args={[0.011, 8, 6]} />
                  </mesh>
                ))}
              </>
            )}
            {look.outfit === 'knit' && (
              <>
                {[-0.06, 0.06].map((y) => (
                  <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, BODY_Z * 1.08, 1]} material={ICING}>
                    <torusGeometry args={[BODY_R * 1.02, 0.012, 6, 28]} />
                  </mesh>
                ))}
                <mesh position={[0, 0, onBody(0, 0) + 0.02]} rotation={[0, 0, Math.PI / 4]} scale={[1, 1, 0.3]} material={ICING}>
                  <octahedronGeometry args={[0.04, 0]} />
                </mesh>
              </>
            )}
            {look.outfit === 'padding' &&
              [-0.1, -0.03, 0.04, 0.11].map((y) => (
                <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, BODY_Z * 1.16, 1]} material={look.scarf}>
                  <torusGeometry args={[BODY_R * Math.cos(y * 3.2) * 1.12, 0.03, 8, 28]} />
                </mesh>
              ))}
            {look.outfit === 'santa' && (
              <>
                <mesh position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, BODY_Z * 1.1, 1]} material={BELT}>
                  <torusGeometry args={[BODY_R * 1.04, 0.02, 6, 28]} />
                </mesh>
                <mesh position={[0, -0.02, onBody(0, -0.02) + 0.03]} material={GOLD}>
                  <boxGeometry args={[0.06, 0.045, 0.015]} />
                </mesh>
                <mesh position={[0, -0.15, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, BODY_Z * 1.05, 1]} material={ICING}>
                  <torusGeometry args={[BODY_R * 0.78, 0.035, 8, 24]} />
                </mesh>
              </>
            )}
            {look.outfit === 'hoodie' && (
              <>
                {/* 등 뒤로 넘긴 후드 + 앞주머니 + 끈 */}
                <mesh position={[0, 0.13, -BODY_R * BODY_Z - 0.02]} rotation={[0.5, 0, 0]} scale={[1, 0.8, 0.7]} material={look.scarf} castShadow>
                  <sphereGeometry args={[0.13, 14, 10]} />
                </mesh>
                <mesh position={[0, -0.07, onBody(0, -0.07) + 0.012]} scale={[1, 1, 0.25]} material={look.scarf}>
                  <boxGeometry args={[0.2, 0.08, 0.06]} />
                </mesh>
                {[-1, 1].map((sx) => (
                  <mesh key={sx} position={[sx * 0.035, 0.07, onBody(sx * 0.035, 0.07) + 0.02]} material={ICING}>
                    <cylinderGeometry args={[0.006, 0.006, 0.09, 5]} />
                  </mesh>
                ))}
              </>
            )}
            {look.outfit === 'tux' && (
              <>
                <mesh position={[0, 0.01, onBody(0, 0.01) - 0.005]} scale={[0.42, 0.85, 0.2]} material={ICING}>
                  <sphereGeometry args={[BODY_R, 14, 12]} />
                </mesh>
                {[-1, 1].map((sx) => (
                  <mesh key={sx} position={[sx * 0.025, NECK_Y - BODY_Y - 0.06, onBody(0, 0.12) + 0.03]} rotation={[0, 0, sx * 0.5]} material={CANDY}>
                    <coneGeometry args={[0.026, 0.05, 4]} />
                  </mesh>
                ))}
              </>
            )}
          </group>
        )}
        {/* 🪽 천사 날개 (Lv.5) */}
        {look.extra === 'wings' &&
          [-1, 1].map((sx) => (
            <mesh key={sx} position={[sx * 0.15, BODY_Y + 0.1, -BODY_R * BODY_Z - 0.04]} rotation={[0.2, sx * 0.5, sx * 0.5]} scale={[0.16, 0.24, 0.03]} material={WING} castShadow>
              <sphereGeometry args={[1, 14, 10]} />
            </mesh>
          ))}
        {/* 🚀 WithSet 제트팩 (Lv.9): 등 뒤 은빛 통 둘 + 불꽃 */}
        {look.extra === 'jetpack' && (
          <group position={[0, BODY_Y + 0.04, -BODY_R * BODY_Z - 0.05]}>
            {[-1, 1].map((sx) => (
              <group key={sx} position={[sx * 0.06, 0, 0]}>
                <mesh material={METAL} castShadow>
                  <cylinderGeometry args={[0.042, 0.042, 0.2, 12]} />
                </mesh>
                <mesh position={[0, 0.12, 0]} material={CANDY}>
                  <coneGeometry args={[0.042, 0.06, 12]} />
                </mesh>
                <mesh position={[0, -0.14, 0]} rotation={[Math.PI, 0, 0]} material={FLAME}>
                  <coneGeometry args={[0.03, 0.08, 10]} />
                </mesh>
              </group>
            ))}
          </group>
        )}
        {/* 👜 퀼팅 체인백: 금 체인을 크로스로 메고 옆구리에 까만 퀼팅 가방 */}
        {look.extra === 'chainbag' && (
          <>
            <group position={[0, BODY_Y + 0.02, 0]} rotation={[0, 0, -0.62]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} scale={[1, BODY_Z * 1.12, 1]} material={GOLD}>
                <torusGeometry args={[BODY_R * 1.07, 0.007, 5, 32]} />
              </mesh>
            </group>
            <group position={[0.18, BODY_Y - 0.1, 0.07]} rotation={[0, 0.45, -0.08]} scale={1.15}>
              <mesh material={QUILT} castShadow>
                <boxGeometry args={[0.12, 0.085, 0.045]} />
              </mesh>
              {[-1, 1].map((d) => (
                <mesh key={d} position={[0, 0, 0.0235]} rotation={[0, 0, d * 0.6]} material={QUILT_LINE}>
                  <boxGeometry args={[0.13, 0.004, 0.002]} />
                </mesh>
              ))}
              <mesh position={[0, 0.012, 0.026]} material={GOLD}>
                <boxGeometry args={[0.026, 0.016, 0.006]} />
              </mesh>
            </group>
          </>
        )}
        {/* ⛓️ 금 체인 목걸이: 굵은 체인 + 동그란 메달 */}
        {look.extra === 'chain' && (
          <group position={[0, NECK_Y - 0.05, 0.14]} rotation={[-0.3, 0, 0]}>
            <mesh rotation={[0, 0, Math.PI]} material={GOLD}>
              <torusGeometry args={[0.1, 0.015, 6, 18, Math.PI]} />
            </mesh>
            <mesh position={[0, -0.115, 0.012]} rotation={[Math.PI / 2, 0, 0]} material={GOLD}>
              <cylinderGeometry args={[0.042, 0.042, 0.014, 16]} />
            </mesh>
          </group>
        )}
        {look.extra === 'cape' && (
          <mesh position={[0, BODY_Y + 0.02, -BODY_R * BODY_Z - 0.015]} rotation={[0.12, 0, 0]} material={look.scarf} castShadow>
            <boxGeometry args={[0.34, 0.36, 0.02]} />
          </mesh>
        )}
        {/* 팔 (어깨 축): 짤막하게 */}
        {[
          [armL, -0.17],
          [armR, 0.17],
        ].map(([ref, x]) => (
          <group key={x as number} ref={ref as RefObject<THREE.Group>} position={[x as number, 0.44, 0]}>
            <mesh position={[0, -0.075, 0]} material={look.outfit === 'varsity' ? ICING : look.dough} scale={[1, 1, 0.75]} castShadow>
              <capsuleGeometry args={[look.outfit === 'varsity' ? 0.072 : 0.068, 0.05, 6, 12]} />
            </mesh>
            {look.extra === 'mittens' ? (
              <mesh position={[0, -0.13, 0]} material={look.scarf} castShadow>
                <sphereGeometry args={[0.072, 12, 10]} />
              </mesh>
            ) : (
              <mesh position={[0, -0.1, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.6]} material={ICING}>
                <torusGeometry args={[0.062, 0.011, 6, 14, Math.PI]} />
              </mesh>
            )}
            {(x as number) < 0 && look.extra === 'candy' && (
              // 지팡이 사탕 (왼손)
              <group position={[0, -0.15, 0.04]} rotation={[0, 0, 1.05]}>
                <mesh material={ICING}>
                  <cylinderGeometry args={[0.016, 0.016, 0.22, 8]} />
                </mesh>
                {[-0.08, -0.03, 0.02, 0.07].map((y) => (
                  <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={CANDY}>
                    <torusGeometry args={[0.017, 0.006, 6, 10]} />
                  </mesh>
                ))}
                <mesh position={[0.035, 0.11, 0]} material={CANDY}>
                  <torusGeometry args={[0.035, 0.016, 8, 14, Math.PI]} />
                </mesh>
              </group>
            )}
            {(x as number) > 0 && (
              // 핫초코 머그 (오른손)
              <group ref={cup} position={[0, -0.16, 0.04]} rotation={[0, 0, -1.05]} visible={false}>
                <mesh material={MUG}>
                  <cylinderGeometry args={[0.06, 0.055, 0.12, 12]} />
                </mesh>
                <mesh position={[0, 0.061, 0]} rotation={[-Math.PI / 2, 0, 0]} material={COCOA}>
                  <circleGeometry args={[0.052, 12]} />
                </mesh>
                <mesh position={[0, 0.07, 0]} material={ICING}>
                  <boxGeometry args={[0.03, 0.025, 0.03]} />
                </mesh>
              </group>
            )}
          </group>
        ))}
        {/* 머리: 크고 동그랗게 (몸보다 크게 = 귀여운 비율) */}
        <group position={[0, HEAD_Y, 0]}>
          <mesh material={look.dough} scale={[HEAD_SX, HEAD_SY, HEAD_SZ]} castShadow>
            <sphereGeometry args={[HEAD_R, 26, 20]} />
          </mesh>
          <Face look={look} />
          {/* 모자·머리 장식은 예전 머리(반지름 0.17) 기준으로 만든 걸 키워서 씌운다 */}
          <group scale={HAT_SCALE} position={[0, 0.01, 0]}>
            {look.hat === 'santa' && (
              <group position={[0, 0.12, -0.01]} rotation={[-0.25, 0, 0.15]}>
                <mesh position={[0, 0.1, 0]} material={look.hatMat} castShadow>
                  <coneGeometry args={[0.14, 0.26, 14]} />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]} material={ICING}>
                  <torusGeometry args={[0.135, 0.035, 8, 18]} />
                </mesh>
                <mesh position={[0, 0.24, 0]} material={ICING}>
                  <sphereGeometry args={[0.04, 10, 8]} />
                </mesh>
              </group>
            )}
            {look.hat === 'beanie' && (
              <group position={[0, 0.06, 0]}>
                <mesh material={look.hatMat} scale={[1.02, 0.85, 0.82]} castShadow>
                  <sphereGeometry args={[0.165, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
                </mesh>
                <mesh position={[0, 0.0, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.8, 1]} material={look.hatMat}>
                  <torusGeometry args={[0.163, 0.022, 6, 20]} />
                </mesh>
                <mesh position={[0, 0.15, 0]} material={ICING}>
                  <sphereGeometry args={[0.048, 10, 8]} />
                </mesh>
              </group>
            )}
            {look.hat === 'elf' && (
              <group position={[0, 0.11, -0.01]} rotation={[-0.35, 0, -0.25]}>
                <mesh position={[0, 0.14, 0]} material={look.hatMat} castShadow>
                  <coneGeometry args={[0.14, 0.32, 14]} />
                </mesh>
                <mesh rotation={[Math.PI / 2, 0, 0]} material={look.hatMat}>
                  <torusGeometry args={[0.135, 0.028, 8, 18]} />
                </mesh>
                <mesh position={[0, 0.31, 0]} material={GOLD}>
                  <sphereGeometry args={[0.032, 10, 8]} />
                </mesh>
              </group>
            )}
            {look.hat === 'antlers' && (
              <group>
                {[-1, 1].map((sx) => (
                  <group key={sx} position={[sx * 0.08, 0.13, -0.02]} rotation={[0, 0, -sx * 0.35]}>
                    <mesh position={[0, 0.08, 0]} material={ANTLER} castShadow>
                      <cylinderGeometry args={[0.014, 0.02, 0.17, 6]} />
                    </mesh>
                    <mesh position={[sx * 0.04, 0.13, 0]} rotation={[0, 0, -sx * 0.9]} material={ANTLER}>
                      <cylinderGeometry args={[0.011, 0.014, 0.09, 6]} />
                    </mesh>
                    <mesh position={[-sx * 0.025, 0.1, 0]} rotation={[0, 0, sx * 0.8]} material={ANTLER}>
                      <cylinderGeometry args={[0.01, 0.012, 0.07, 6]} />
                    </mesh>
                  </group>
                ))}
              </group>
            )}
            {look.hat === 'cat' && (
              <group>
                {[-1, 1].map((sx) => (
                  <group key={sx} position={[sx * 0.1, 0.13, 0]} rotation={[0, 0, -sx * 0.4]}>
                    <mesh material={look.dough} scale={[1, 1, 0.55]} castShadow>
                      <coneGeometry args={[0.055, 0.1, 4]} />
                    </mesh>
                    <mesh position={[0, -0.008, 0.02]} scale={[1, 1, 0.3]} material={PINK}>
                      <coneGeometry args={[0.032, 0.065, 4]} />
                    </mesh>
                  </group>
                ))}
              </group>
            )}
            {/* ⚡ 번개 귀 머리띠 (Lv.3): 노란 머리띠에 끝이 까만 긴 귀 */}
            {look.hat === 'bolt' && (
              <group>
                <mesh position={[0, 0.02, 0]} material={BOLT}>
                  <torusGeometry args={[0.176, 0.014, 6, 20, Math.PI]} />
                </mesh>
                {[-1, 1].map((sx) => (
                  <group key={sx} position={[sx * 0.12, 0.2, 0]} rotation={[0, 0, -sx * 0.42]}>
                    <mesh material={BOLT} scale={[1, 1, 0.5]} castShadow>
                      <coneGeometry args={[0.07, 0.32, 10]} />
                    </mesh>
                    <mesh position={[0, 0.115, 0]} material={BOLT_TIP} scale={[1, 1, 0.52]}>
                      <coneGeometry args={[0.033, 0.09, 10]} />
                    </mesh>
                  </group>
                ))}
              </group>
            )}
            {/* 🧑‍🚀 우주 헬멧 (Lv.7): 머리를 감싸는 유리 방울 + 흰 목테 */}
            {look.hat === 'astro' && (
              <group>
                <mesh position={[0, -0.01, 0]} material={GLASS}>
                  <sphereGeometry args={[0.235, 24, 18]} />
                </mesh>
                <mesh position={[0, -0.2, 0]} rotation={[Math.PI / 2, 0, 0]} material={ICING}>
                  <torusGeometry args={[0.15, 0.03, 8, 24]} />
                </mesh>
                <mesh position={[0.17, 0.08, 0]} material={CANDY}>
                  <sphereGeometry args={[0.022, 8, 6]} />
                </mesh>
              </group>
            )}
            {/* 🧢 거꾸로 볼캡: 챙이 뒤로 */}
            {look.hat === 'cap' && (
              <group position={[0, 0.05, 0]} rotation={[-0.1, 0, 0]}>
                <mesh material={look.hatMat} scale={[1.03, 0.78, 0.98]} castShadow>
                  <sphereGeometry args={[0.17, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
                </mesh>
                <mesh position={[0, 0.005, -0.2]} scale={[1, 1, 1.25]} material={look.hatMat}>
                  <cylinderGeometry args={[0.1, 0.1, 0.012, 16, 1, false, Math.PI / 2, Math.PI]} />
                </mesh>
                <mesh position={[0, 0.135, 0]} material={look.hatMat}>
                  <sphereGeometry args={[0.02, 8, 6]} />
                </mesh>
              </group>
            )}
            {/* 🪣 버킷햇: 둥근 통 + 아래로 처진 챙 */}
            {look.hat === 'bucket' && (
              <group position={[0, 0.03, 0]}>
                <mesh position={[0, 0.085, 0]} material={look.hatMat} castShadow>
                  <cylinderGeometry args={[0.13, 0.172, 0.12, 20]} />
                </mesh>
                <mesh position={[0, 0.0, 0]} material={look.hatMat} castShadow>
                  <cylinderGeometry args={[0.172, 0.23, 0.06, 24]} />
                </mesh>
              </group>
            )}
            {/* 😇 천사 고리: 머리 위에 떠 있는 빛나는 고리 */}
            {look.hat === 'halo' && (
              <mesh position={[0, 0.27, -0.01]} rotation={[Math.PI / 2 - 0.15, 0, 0]} material={HALO}>
                <torusGeometry args={[0.12, 0.018, 8, 28]} />
              </mesh>
            )}
            {look.hat === 'crown' && (
              <group position={[0, 0.13, 0]}>
                <mesh material={GOLD} castShadow>
                  <cylinderGeometry args={[0.1, 0.11, 0.07, 16, 1, true]} />
                </mesh>
                {Array.from({ length: 6 }, (_, i) => {
                  const a = (i / 6) * Math.PI * 2
                  return (
                    <mesh key={i} position={[Math.cos(a) * 0.1, 0.06, Math.sin(a) * 0.1]} material={GOLD}>
                      <coneGeometry args={[0.022, 0.06, 6]} />
                    </mesh>
                  )
                })}
                <mesh position={[0, 0.0, 0.105]} material={paint('#c62a24', 0.3)}>
                  <sphereGeometry args={[0.018, 8, 6]} />
                </mesh>
              </group>
            )}
            {(look.hat === 'earmuffs' || look.hat === 'headphones') && (
              <group>
                <mesh position={[0, 0.02, 0]} material={look.hatMat} castShadow>
                  <torusGeometry args={[0.178, look.hat === 'headphones' ? 0.02 : 0.016, 6, 20, Math.PI]} />
                </mesh>
                {[-1, 1].map((sx) =>
                  look.hat === 'earmuffs' ? (
                    <mesh key={sx} position={[sx * 0.17, 0.0, 0]} material={ICING} scale={[0.7, 1, 1]}>
                      <sphereGeometry args={[0.055, 10, 8]} />
                    </mesh>
                  ) : (
                    <mesh key={sx} position={[sx * 0.172, 0.0, 0]} rotation={[0, 0, Math.PI / 2]} material={look.hatMat}>
                      <cylinderGeometry args={[0.058, 0.058, 0.045, 16]} />
                    </mesh>
                  ),
                )}
              </group>
            )}
            {look.extra === 'bow' && (
              <group position={[0.12, 0.12, 0.03]} rotation={[0, 0, -0.5]}>
                {[-1, 1].map((sx) => (
                  <mesh key={sx} position={[sx * 0.035, 0, 0]} rotation={[0, 0, (sx * Math.PI) / 2]} material={paint('#e8436a', 0.5)}>
                    <coneGeometry args={[0.03, 0.06, 8]} />
                  </mesh>
                ))}
                <mesh material={paint('#e8436a', 0.5)}>
                  <sphereGeometry args={[0.015, 8, 6]} />
                </mesh>
              </group>
            )}
            {look.extra === 'star' && (
              <mesh position={[-0.11, 0.1, 0.04]} rotation={[0, 0, 0.3]} material={GOLD}>
                <octahedronGeometry args={[0.035, 0]} />
              </mesh>
            )}
          </group>
        </group>
        {/* 목도리 (머리와 몸 사이) */}
        <mesh position={[0, NECK_Y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.75, 1]} material={look.scarf} castShadow>
          <torusGeometry args={[0.15, 0.045, 8, 20]} />
        </mesh>
        <mesh position={[0.08, NECK_Y - 0.08, 0.12]} rotation={[0.25, 0, 0.2]} material={look.scarf}>
          <boxGeometry args={[0.065, 0.13, 0.03]} />
        </mesh>
        {look.extra === 'bell' && (
          <mesh position={[-0.04, NECK_Y - 0.05, 0.15]} material={GOLD}>
            <sphereGeometry args={[0.035, 10, 8]} />
          </mesh>
        )}
      </group>
      </group>

      {/* 그림자 대신 발밑 원 (내 캐릭터는 눈에 띄게) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.3, 24]} />
        <meshBasicMaterial color={me ? '#ffcf4a' : '#000000'} transparent opacity={me ? 0.55 : 0.12} depthWrite={false} />
      </mesh>

      {name && (
        <Html position={[0, 1.3, 0]} center distanceFactor={9} zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
          <div ref={tag} className={`tag${me ? ' me' : ''}${dim ? ' dim' : ''}`} style={{ transition: 'opacity 0.3s' }}>
            {me ? `${name} (나)` : name}
          </div>
          <div ref={hpBar} className="hpbar" style={{ display: 'none' }}>
            <i />
          </div>
          <div ref={bubble} className="bubble" />
          <div ref={pop} className="emote-pop" />
        </Html>
      )}
    </group>
  )
}

// ✨ 오라: 쿠키 둘레를 도는 작은 반짝이들. 사람이 여럿이라 조각 수는 적게 (12개 안쪽)
type AuraKind = Exclude<Look['aura'], 'none'>
const AURA_MAT = (c: string, glow = 1.6) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: glow, toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false })
const AURA_SPEC: Record<AuraKind, { n: number; mats: THREE.Material[]; geo: THREE.BufferGeometry; r: number; motion: 'orbit' | 'rise' | 'ring' | 'wave' }> = {
  snow: { n: 8, mats: [AURA_MAT('#e8f6ff', 1.2)], geo: new THREE.OctahedronGeometry(0.035, 0), r: 0.45, motion: 'orbit' },
  heart: { n: 7, mats: [AURA_MAT('#ff6f9f'), AURA_MAT('#ffb3cb')], geo: new THREE.SphereGeometry(0.035, 8, 6), r: 0.38, motion: 'rise' },
  star: { n: 10, mats: [AURA_MAT('#ffe27a', 2)], geo: new THREE.OctahedronGeometry(0.03, 0), r: 0.5, motion: 'ring' },
  flame: { n: 10, mats: [AURA_MAT('#ff7a1a', 2.4), AURA_MAT('#ffc23c', 2.4)], geo: new THREE.ConeGeometry(0.04, 0.12, 6), r: 0.33, motion: 'rise' },
  aurora: { n: 12, mats: ['#5affc8', '#5ab8ff', '#b77bff'].map((c) => AURA_MAT(c, 1.8)), geo: new THREE.BoxGeometry(0.025, 0.22, 0.025), r: 0.52, motion: 'wave' },
  planet: { n: 3, mats: [AURA_MAT('#ffb36b', 0.9), AURA_MAT('#7fc4ff', 0.9), AURA_MAT('#c99bff', 0.9)], geo: new THREE.SphereGeometry(0.07, 14, 10), r: 0.6, motion: 'orbit' },
  legend: { n: 12, mats: [AURA_MAT('#ffd23f', 2.6), AURA_MAT('#fff6c8', 2.6)], geo: new THREE.OctahedronGeometry(0.04, 0), r: 0.55, motion: 'ring' },
}
const RING_MAT = AURA_MAT('#ffd23f', 2)
function Aura({ kind, seed }: { kind: AuraKind; seed: number }) {
  const g = useRef<THREE.Group>(null)
  const spec = AURA_SPEC[kind]
  useFrame(({ clock }) => {
    const grp = g.current
    if (!grp) return
    const t = clock.elapsedTime + seed
    grp.children.forEach((m, i) => {
      if (m.userData.ring) {
        m.rotation.z = t * 0.6
        return
      }
      const k = i / spec.n
      const a = k * Math.PI * 2
      if (spec.motion === 'orbit') {
        const aa = a + t * (kind === 'planet' ? 0.9 : 0.7)
        m.position.set(Math.cos(aa) * spec.r, 0.65 + Math.sin(t * 1.3 + i) * (kind === 'planet' ? 0.25 : 0.35), Math.sin(aa) * spec.r)
        m.rotation.y = t * 2
      } else if (spec.motion === 'rise') {
        const u = (t * 0.45 + k) % 1 // 0→1 올라가며 사라진다
        const aa = a + i * 1.7
        m.position.set(Math.cos(aa) * spec.r * (1 - u * 0.4), 0.1 + u * 1.15, Math.sin(aa) * spec.r * (1 - u * 0.4))
        m.scale.setScalar(Math.sin(u * Math.PI) * 1.2 + 0.05)
      } else if (spec.motion === 'ring') {
        const aa = a + t * 0.8
        m.position.set(Math.cos(aa) * spec.r, 0.08 + Math.sin(t * 3 + i * 2) * 0.05, Math.sin(aa) * spec.r)
        m.rotation.y = t * 3
        m.scale.setScalar(0.8 + Math.sin(t * 5 + i) * 0.35)
      } else {
        const aa = a + t * 0.35
        m.position.set(Math.cos(aa) * spec.r, 0.55 + Math.sin(t * 1.6 + i * 0.9) * 0.3, Math.sin(aa) * spec.r)
        m.scale.y = 0.7 + Math.sin(t * 2 + i) * 0.5
      }
    })
  })
  return (
    <group ref={g}>
      {Array.from({ length: spec.n }, (_, i) => (
        <mesh key={i} geometry={spec.geo} material={spec.mats[i % spec.mats.length]} />
      ))}
      {(kind === 'legend' || kind === 'star') && (
        <mesh userData={{ ring: true }} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} material={RING_MAT}>
          <ringGeometry args={[spec.r - 0.03, spec.r, 40]} />
        </mesh>
      )}
    </group>
  )
}
