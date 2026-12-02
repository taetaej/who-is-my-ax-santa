import { useEffect, useRef, useState } from 'react'

// 🎓 처음 들어온 사람을 위한 조작 튜토리얼
// 한 단계씩 "직접 해 보면" 다음으로 넘어간다. 건너뛰기도 된다.
// 이 브라우저에서 한 번 끝내면 다시 안 나온다 (더보기 → 튜토리얼 다시 하기로 언제든).

const MOVE = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'])

type Step = {
  icon: string
  title: string
  keys: string[]
  text: string
  /** 직접 해 보는 단계가 아니면 버튼으로 넘어간다 */
  button?: string
}

const STEPS: Step[] = [
  { icon: '🚶', title: '걸어 볼까요?', keys: ['←', '↑', '↓', '→'], text: '방향키(또는 WASD)로 쿠키를 움직여 보세요' },
  { icon: '🏃', title: '이번엔 달리기!', keys: ['Shift', '+', '방향키'], text: 'Shift 를 누른 채로 움직이면 빨라져요' },
  { icon: '👋', title: '인사해 봐요', keys: ['Space'], text: '폴짝 뛰면서 "안녕!" 해요. 썰매 출발할 때도 Space 연타!' },
  { icon: '🎥', title: '시야 돌리기', keys: ['화면 끌기', 'Q', 'R', '휠'], text: '화면을 끌거나 Q·R 로 돌리고, 휠로 당겨 보세요. C 는 원래대로' },
  { icon: '❄️', title: '눈덩이 던지기', keys: ['F'], text: 'F 를 꾹 눌렀다 떼면 멀리 날아가요. 날아오는 눈덩이는 X 를 누르고 웅크려서 피해요!' },
  { icon: '💬', title: '반응 보내기', keys: ['1', '~', '8'], text: '숫자키로 하트·웃음 같은 반응을 띄워요' },
  {
    icon: '🗣️',
    title: '말 걸기 · 타기',
    keys: ['E'],
    text: '엘프나 간판, 썰매 앞에서 E 를 누르면 말을 걸거나 탈 수 있어요. M 은 마을 전경, 아래 메뉴엔 할 일이 다 있어요',
    button: '마을 구경 시작! 🎄',
  },
]

const KEY = (id: number) => `santa-tutorial-done:${id}`
export function tutorialDone(id: number) {
  try {
    return localStorage.getItem(KEY(id)) === '1'
  } catch {
    return true // 저장소를 못 쓰면 매번 띄우지 않는다
  }
}
function markDone(id: number) {
  try {
    localStorage.setItem(KEY(id), '1')
  } catch {
    /* 다음에 또 보일 뿐 */
  }
}

const typing = (e: Event) => {
  const t = e.target as HTMLElement | null
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)
}

export function Tutorial({ playerId, show, onClose }: { playerId: number; show: boolean; onClose: () => void }) {
  const [i, setI] = useState(0)
  const [ok, setOk] = useState(false) // 방금 해냈다 (잠깐 ✓ 보여 주고 다음 단계로)
  const step = STEPS[i]
  const last = i === STEPS.length - 1

  const finish = () => {
    markDone(playerId)
    onClose()
  }
  const finishRef = useRef(finish)
  finishRef.current = finish

  // 해냈으면 0.9초 뒤 다음 단계
  useEffect(() => {
    if (!ok) return
    const t = setTimeout(() => {
      setOk(false)
      setI((n) => n + 1)
    }, 900)
    return () => clearTimeout(t)
  }, [ok])

  // 이 단계를 직접 해 봤는지 지켜본다
  useEffect(() => {
    if (!show || ok || step.button) return
    const held = new Set<string>()
    let walkTimer: ReturnType<typeof setTimeout> | null = null
    let fFrom = 0
    let drag: { x: number; y: number } | null = null
    const done = () => setOk(true)

    const down = (e: KeyboardEvent) => {
      if (typing(e)) return
      if (MOVE.has(e.code)) held.add(e.code)
      if (i === 0 && MOVE.has(e.code) && !walkTimer) walkTimer = setTimeout(done, 1200) // 조금 걸어 보면 통과
      if (i === 1 && e.shiftKey && held.size > 0) done()
      if (i === 2 && e.code === 'Space') done()
      if (i === 3 && (e.code === 'KeyQ' || e.code === 'KeyR')) done()
      if (i === 4 && e.code === 'KeyF' && !e.repeat) fFrom = performance.now()
      if (i === 5 && /^Digit[1-8]$/.test(e.code)) done()
    }
    const up = (e: KeyboardEvent) => {
      held.delete(e.code)
      if (i === 4 && e.code === 'KeyF' && fFrom && performance.now() - fFrom > 250) done()
    }
    const wheel = () => i === 3 && done()
    const pdown = (e: PointerEvent) => {
      if ((e.target as HTMLElement | null)?.tagName === 'CANVAS') drag = { x: e.clientX, y: e.clientY }
    }
    const pmove = (e: PointerEvent) => {
      if (i === 3 && drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 60) done()
    }
    const pup = () => (drag = null)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('wheel', wheel, { passive: true })
    window.addEventListener('pointerdown', pdown)
    window.addEventListener('pointermove', pmove)
    window.addEventListener('pointerup', pup)
    return () => {
      if (walkTimer) clearTimeout(walkTimer)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('wheel', wheel)
      window.removeEventListener('pointerdown', pdown)
      window.removeEventListener('pointermove', pmove)
      window.removeEventListener('pointerup', pup)
    }
  }, [show, ok, i, step.button])

  if (!show) return null
  return (
    <div className={`tutorial ${ok ? 'ok' : ''}`} role="dialog" aria-label="조작 튜토리얼">
      <div className="tut-top">
        <span className="tut-count">
          튜토리얼 {i + 1}/{STEPS.length}
        </span>
        <span className="tut-dots">
          {STEPS.map((_, k) => (
            <i key={k} className={k < i || (k === i && ok) ? 'on' : k === i ? 'now' : ''} />
          ))}
        </span>
        <button className="tut-skip" onClick={finish}>
          건너뛰기
        </button>
      </div>
      <div className="tut-body">
        <span className="tut-icon">{ok ? '✅' : step.icon}</span>
        <div>
          <b>{ok ? '좋아요!' : step.title}</b>
          <p>{step.text}</p>
          <div className="tut-keys">
            {step.keys.map((k, n) => (k === '+' || k === '~' ? <span key={n}>{k}</span> : <kbd key={n}>{k}</kbd>))}
            {!step.button && !ok && <span className="tut-try">직접 해 보세요</span>}
          </div>
        </div>
      </div>
      {last && (
        <button className="primary tut-go" onClick={finish}>
          {step.button}
        </button>
      )}
    </div>
  )
}
