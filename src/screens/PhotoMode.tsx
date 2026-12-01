import { Camera, CheckCircle, DownloadSimple, X } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { api } from '../api'
import { snap } from '../scene/snap'
import { snow } from '../scene/snowball'

// 📸 사진 찍기: 언제든 마을을 찍어서 내 컴퓨터에 저장 (jpg).
// 🎁 산타 주간(mission)에는 보너스 미션도: 챙길 사람이 5m 안에 있을 때 찍은 사진을 제출하면, 공개일 발표 화면(정체 공개)에서만 열린다.
// 찍는 동안에도 걸어 다닐 수 있다. 3D 화면만 찍힌다 (이름표·말풍선·메뉴는 사진에 안 나옴).

const NEAR = 5
const MAX_W = 1024

/** 지금 3D 장면을 jpeg 로. max = 긴 쪽 최대 px (미션 제출용은 1024, 내 컴퓨터 저장은 원래 크기) */
function capture(max = MAX_W, quality = 0.82): string | null {
  const src = snap.take?.()
  if (!src) return null
  const k = Math.min(1, max / src.width)
  const c = document.createElement('canvas')
  c.width = Math.round(src.width * k)
  c.height = Math.round(src.height * k)
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', quality)
}

/** 내 컴퓨터에 저장 (다운로드) */
function download(dataUrl: string) {
  const a = document.createElement('a')
  const stamp = new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Seoul' }).replace(/[: ]/g, '-')
  a.href = dataUrl
  a.download = `AX산타마을-${stamp}.jpg`
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export function PhotoMode({ mission, onClose, onSaved }: { mission: boolean; onClose: () => void; onSaved: (text: string) => void }) {
  const [target, setTarget] = useState<string | null>(null)
  const [near, setNear] = useState(false)
  const [shot, setShot] = useState<{ full: string; small: string; near: boolean } | null>(null)
  const [saved, setSaved] = useState(false)
  const [flash, setFlash] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!mission) return
    api.manito().then((m) => setTarget(m.name), (e: Error) => setError(e.message))
  }, [mission])
  // 챙길 사람이 가까이 있는지 0.4초마다
  useEffect(() => {
    if (!target) return
    const t = setInterval(() => {
      const me = snow.me?.s
      const it = [...snow.peers.values()].find((p) => p.name === target)
      setNear(!!me && !!it && Math.hypot(it.s.x - me.x, it.s.z - me.z) <= NEAR)
    }, 400)
    return () => clearInterval(t)
  }, [target])

  const dev = import.meta.env.DEV // 로컬에선 혼자서도 찍어 볼 수 있게
  const click = () => {
    setError('')
    const full = capture(4096, 0.92)
    const small = capture()
    if (!full || !small) return setError('화면을 찍지 못했어요. 다시 해 볼까요?')
    const wasNear = mission && (near || dev)
    setFlash((n) => n + 1)
    setSaved(false)
    setTimeout(() => setShot({ full, small, near: wasNear }), 180)
  }
  const saveLocal = () => {
    if (!shot) return
    download(shot.full)
    setSaved(true)
  }
  const submit = async () => {
    if (!shot) return
    setBusy(true)
    try {
      await api.savePhoto(shot.small)
      onSaved('📸 사진 저장! 보너스 미션 완료 +40 XP · 공개일에 같이 봐요 🤫')
      onClose()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {flash > 0 && <div key={flash} className="photo-flash" />}
      {!shot ? (
        <div className="photo-bar" role="dialog" aria-label="사진 모드">
          <div className="photo-info">
            <b>📸 사진 찍기</b>
            {!mission ? (
              <span>걸어 다니며 원하는 장면에서 찰칵 · 내 컴퓨터에 저장할 수 있어요</span>
            ) : (
            <span className={near ? 'ok' : ''}>
              {target ? (
                near ? (
                  <>
                    <CheckCircle size={15} weight="fill" /> 챙길 사람이 근처에 있어요! 지금 찰칵
                  </>
                ) : (
                  '🎁 보너스 미션: 챙길 사람 옆(5m 안)에서 찍으면 제출할 수 있어요'
                )
              ) : (
                '불러오는 중…'
              )}
              {dev && !near && <em> (로컬 테스트: 혼자서도 제출돼요)</em>}
            </span>
            )}
            {error && <span className="photo-err">{error}</span>}
          </div>
          <button className="primary photo-shutter" onClick={click}>
            <Camera size={20} weight="fill" /> 찰칵
          </button>
          <button className="ghost" onClick={onClose} aria-label="사진 모드 닫기">
            <X size={16} weight="bold" />
          </button>
        </div>
      ) : (
        <div className="backdrop" onClick={(e) => e.target === e.currentTarget && setShot(null)}>
          <div className="modal">
            <div className="panel photo-preview">
              <h2>📸 찰칵!</h2>
              <img src={shot.full} alt="마을에서 찍은 사진" />
              {shot.near && <p className="muted small">🎁 챙길 사람이 찍혔어요! 미션으로 제출하면 공개일에 정체를 공개할 때 이 사진이 같이 나와요. 다시 제출하면 바뀌어요.</p>}
              {mission && !shot.near && <p className="muted small">챙길 사람이 5m 안에 없어서 미션으로는 제출할 수 없어요. 내 컴퓨터에는 저장할 수 있어요.</p>}
              {error && <p className="error">{error}</p>}
              <div className="letter-actions">
                <button className="ghost" onClick={() => setShot(null)} disabled={busy}>
                  다시 찍기
                </button>
                <button className={shot.near ? 'ghost' : 'primary'} onClick={saveLocal} disabled={busy}>
                  <DownloadSimple size={16} weight="bold" /> {saved ? '저장했어요 ✓' : '내 컴퓨터에 저장'}
                </button>
                {shot.near && (
                  <button className="primary" onClick={submit} disabled={busy}>
                    {busy ? '제출 중…' : '🎁 미션으로 제출'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
