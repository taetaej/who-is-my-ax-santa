import { PerformanceMonitor } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import * as THREE from 'three'
import { emotes } from './emote'

// 💻 저사양 자동 모드: 처음 몇 초 동안 화면이 느린지 재 보고, 느리면 알아서 가볍게 그린다.
// - 선명도 1배 (고해상도 화면에서 칠할 점이 절반 이하로)
// - 그림자 끄기 (그림자용으로 한 번 더 그리는 일이 없어진다)
// - 점 조명(모닥불·가로등 등) 끄기 (화면의 모든 점마다 하던 조명 계산이 줄어든다)
// 빠른 컴퓨터는 그대로. 한 번 가벼워지면 그 창을 닫을 때까지 그대로 둔다 (왔다 갔다 하면 더 버벅인다).
// 확인용: 주소 뒤에 ?low=1 이면 항상 저사양, ?low=0 이면 항상 보통.

const force = (() => {
  try {
    const v = new URLSearchParams(location.search).get('low')
    return v === '1' ? true : v === '0' ? false : null
  } catch {
    return null
  }
})()

let low = force ?? false
const subs = new Set<() => void>()
function setLow(v: boolean) {
  if (low === v) return
  low = v
  subs.forEach((f) => f())
}

export function useLowSpec() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f)
      return () => void subs.delete(f)
    },
    () => low,
  )
}

const WARMUP_MS = 4000 // 처음엔 셰이더 준비 등으로 원래 느리니 잠깐 기다렸다 잰다
const MIN_FPS = 40

/** Canvas 안에 둔다: 느린지 재고, 저사양이면 점 조명을 끈다 */
export function LowSpecWatch() {
  const isLow = useLowSpec()
  const [measure, setMeasure] = useState(false)
  useEffect(() => {
    if (force !== null) return
    const t = setTimeout(() => setMeasure(true), WARMUP_MS)
    return () => clearTimeout(t)
  }, [])

  // 점 조명 끄기: 나중에 새로 생기는 조명도 있으니 2초마다 한 번 훑는다
  const scene = useThree((s) => s.scene)
  const last = useRef(-10)
  useFrame(({ clock }) => {
    if (!isLow || clock.elapsedTime - last.current < 2) return
    last.current = clock.elapsedTime
    scene.traverse((o) => {
      if ((o as THREE.PointLight).isPointLight && o.visible) o.visible = false
    })
  })

  if (!measure || isLow) return null
  return (
    <PerformanceMonitor
      ms={250}
      iterations={12}
      bounds={(rate) => [Math.min(MIN_FPS, rate * 0.6), rate + 10]}
      onDecline={() => {
        setLow(true)
        emotes.toast?.('💻 이 컴퓨터에 맞게 마을을 가볍게 바꿨어요 (그림자·조명 줄임)')
      }}
    />
  )
}
