import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { labelHue, mmss, onAir, songsFrom, type Song } from '../carol'
import { music } from '../scene/music'

// 📻 AX 캐롤 라디오 (🔥 불멍 회의실). 마을 어디서든 잔잔하게 들리고, 모닥불에 가까울수록 커진다.
// - 불가에서는 큰 카드, 멀리서는 작은 "지금 나오는 곡" 알약만 보인다.
// - 곡은 src/carols/ 폴더의 음원 파일. 라디오처럼 모두 같은 곡의 같은 부분을 듣는다 (carol.ts onAir).
// - 🎧 나만 듣기: 플레이리스트에서 곡을 누르면 나만 그 곡부터 차례로 듣는다. 라디오로 언제든 돌아간다.
// - 소리를 분석해 박자를 3D 장면(스피커·불·전구)에 알려 준다 (scene/music.ts).

const FILES = import.meta.glob('../carols/*.{mp3,m4a,ogg,wav,aac,MP3,M4A}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
const COVERS = import.meta.glob('../carols/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>
export const SONGS: Song[] = songsFrom(FILES, COVERS)

const MUTE_KEY = 'santa-carol-muted'
const readMuted = () => {
  try {
    return localStorage.getItem(MUTE_KEY) === '1'
  } catch {
    return false
  }
}

/** 곡 길이를 미리 읽어 둔다 (파일 앞부분만). 모두 같은 파일이라 모두 같은 길이 → 같은 라디오 시간표 */
function useDurations(songs: Song[], enabled: boolean) {
  const [d, setD] = useState<Record<string, number>>({})
  useEffect(() => {
    if (!enabled) return
    const els = songs.map((s) => {
      const a = new Audio()
      a.preload = 'metadata'
      a.onloadedmetadata = () => setD((prev) => ({ ...prev, [s.file]: a.duration }))
      a.onerror = () => setD((prev) => ({ ...prev, [s.file]: 0 }))
      a.src = s.url
      return a
    })
    return () => els.forEach((a) => (a.src = ''))
  }, [songs, enabled])
  return d
}

/** 소리 분석기를 붙인다 (처음 재생할 때 한 번). 못 붙이면 3D 는 가짜 박자로 움직인다 */
function attachAnalyser(a: HTMLAudioElement) {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new Ctx()
    const src = ctx.createMediaElementSource(a)
    const an = ctx.createAnalyser()
    an.fftSize = 256
    an.smoothingTimeConstant = 0.6
    src.connect(an)
    an.connect(ctx.destination)
    const bins = new Uint8Array(an.frequencyBinCount)
    music.read = () => {
      an.getByteFrequencyData(bins)
      let bass = 0
      for (let i = 1; i < 6; i++) bass += bins[i]
      let all = 0
      for (let i = 1; i < 64; i++) all += bins[i]
      return { bass: bass / (5 * 255), level: Math.min(1, (all / (63 * 255)) * 2.2) }
    }
    return ctx
  } catch {
    return null
  }
}

/** 모닥불에서 먼 곳의 볼륨 (잔잔하게). 불가(level 1)에서는 1 */
export const FAR_VOLUME = 0.12
export const carolVolume = (level: number) => FAR_VOLUME + (1 - FAR_VOLUME) * Math.min(1, Math.max(0, level))
/** 🎧 나만 듣기는 어디서든 또렷하게 */
const MINE_VOLUME = 0.85
const nextOf = (file: string) => SONGS[(SONGS.findIndex((s) => s.file === file) + 1) % SONGS.length].file

export function CarolPlayer({ level, onSongChange }: { level: number; onSongChange?: (text: string) => void }) {
  const near = level > 0 // 불가 근처 → 큰 카드
  const durations = useDurations(SONGS, SONGS.length > 0)
  const audio = useRef<HTMLAudioElement | null>(null)
  const ctx = useRef<AudioContext | null | undefined>(undefined)
  const [muted, setMuted] = useState(readMuted)
  const [blocked, setBlocked] = useState(false) // 브라우저가 자동재생을 막은 경우
  const [listOpen, setListOpen] = useState(false)
  const [open, setOpen] = useState(false) // 불가가 아니어도 🎵 로 카드를 연다
  const [mine, setMine] = useState<string | null>(null) // 🎧 나만 듣는 곡 (null = 라디오)
  const [minePaused, setMinePaused] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const lastFile = useRef<string | null>(null)
  const songChange = useRef(onSongChange)
  songChange.current = onSongChange

  // 1초마다 시계 → 지금 흐르는 곡
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const air = useMemo(() => onAir(SONGS, (s) => durations[s.file] ?? 0, now), [durations, now])

  const play = (a: HTMLAudioElement) => {
    if (ctx.current === undefined) ctx.current = attachAnalyser(a)
    void ctx.current?.resume()
    a.play().then(
      () => {
        setBlocked(false)
        music.playing = true
      },
      () => {
        setBlocked(true)
        music.playing = false
      },
    )
  }

  const mySong = mine ? (SONGS.find((s) => s.file === mine) ?? null) : null

  // 🎧 나만 듣기: 고른 곡을 처음부터, 끝나면 다음 곡
  useEffect(() => {
    if (!mySong) return
    const a = (audio.current ??= new Audio())
    music.song = { title: mySong.title, composer: mySong.composer }
    a.onended = () => setMine(nextOf(mySong.file))
    a.volume = MINE_VOLUME
    if (lastFile.current !== mySong.file) {
      lastFile.current = mySong.file
      a.src = mySong.url
      a.currentTime = 0
    }
    if (muted || minePaused) {
      a.pause()
      music.playing = false
    } else if (a.paused) play(a)
  }, [mySong, muted, minePaused])

  // 📻 라디오: 곡이 바뀌면 그 곡을 그 위치부터. 같은 곡이면 너무 어긋났을 때만 맞춘다
  useEffect(() => {
    if (mine) return
    const a = (audio.current ??= new Audio())
    a.onended = null
    music.song = air ? { title: air.song.title, composer: air.song.composer } : null
    if (muted || !air) {
      a.pause()
      music.playing = false
      return
    }
    a.volume = carolVolume(level)
    const changed = lastFile.current !== air.song.file
    if (changed) {
      if (lastFile.current !== null) songChange.current?.(`🎶 다음 곡: ${air.song.title}${air.song.composer ? ` — ${air.song.composer}` : ''}`)
      lastFile.current = air.song.file
      a.src = air.song.url
      a.currentTime = air.pos
    } else if (Math.abs(a.currentTime - air.pos) > 2.5) a.currentTime = air.pos
    if (a.paused) play(a)
    music.playing = !a.paused
  }, [muted, level, air, mine])

  useEffect(
    () => () => {
      audio.current?.pause()
      music.playing = false
      music.song = null
    },
    [],
  )

  const toggle = () => {
    const m = !muted
    setMuted(m)
    try {
      localStorage.setItem(MUTE_KEY, m ? '1' : '0')
    } catch {
      /* 저장 못 해도 괜찮다 */
    }
  }
  const playNow = () => {
    const a = audio.current
    if (!a || !air) return
    a.currentTime = air.pos
    play(a)
  }

  const pick = (file: string) => {
    setMinePaused(false)
    if (file === mine) {
      // 같은 곡을 다시 누르면 처음부터
      if (audio.current) audio.current.currentTime = 0
      return
    }
    setMine(file)
  }
  const backToRadio = () => {
    lastFile.current = null // 돌아갈 때 "다음 곡" 알림은 안 띄운다
    setMine(null)
    setMinePaused(false)
  }

  // 화면에 보일 곡: 나만 듣는 곡 또는 라디오 곡
  const cur = mySong ?? air?.song ?? null
  const a = audio.current
  const pos = mySong ? (a?.currentTime ?? 0) : (air?.pos ?? 0)
  const len = mySong ? durations[mySong.file] || a?.duration || 0 : air ? air.pos + air.left : 0
  const playing = !muted && !blocked && !!cur && !(mySong && minePaused)
  const hue = cur ? labelHue(cur.title) : 8
  const shown = near || open
  const openList = () => {
    setOpen(true)
    setListOpen(true)
  }

  return (
    <>
    {SONGS.length > 0 && (
      <div className={`carol-mini ${!shown ? 'on' : ''}`} aria-hidden={shown}>
        <div className={`vinyl ${playing ? 'spin' : ''} ${cur?.cover ? 'has-cover' : ''}`} style={{ '--hue': hue } as CSSProperties}>
          <i style={cur?.cover ? { backgroundImage: `url("${cur.cover}")` } : undefined} />
        </div>
        {blocked && !muted && air && !mySong ? (
          <button className="carol-mini-play" onClick={playNow}>
            ▶ 캐롤 같이 듣기
          </button>
        ) : (
          <span className="carol-mini-t" title={cur ? `${cur.title}${cur.composer ? ` — ${cur.composer}` : ''}` : undefined}>
            {mySong ? `🎧 ${mySong.title}` : air ? air.song.title : '📻 AX 캐롤 라디오'}
          </span>
        )}
        <button className="carol-mute" onClick={openList} title="플레이리스트 · 나만 듣기">
          🎵
        </button>
        <button className="carol-mute" onClick={toggle} title={muted ? '소리 켜기' : '소리 끄기'}>
          {muted ? '🔇' : '🔊'}
        </button>
      </div>
    )}
    <div className={`carol ${shown ? 'on' : ''}`} aria-hidden={!shown}>
      <p className="carol-kicker">
        {mySong ? '🎧 나만 듣는 중' : '📻 AX 캐롤 라디오'} {SONGS.length > 0 && <span>· {SONGS.length}곡</span>}
        <button className="carol-mute" onClick={toggle} title={muted ? '소리 켜기' : '소리 끄기'}>
          {muted ? '🔇' : '🔊'}
        </button>
        {open && !near && (
          <button className="carol-mute" onClick={() => setOpen(false)} title="접기">
            ✕
          </button>
        )}
      </p>
      <div className="carol-now">
        <div className={`vinyl ${playing ? 'spin' : ''} ${cur?.cover ? 'has-cover' : ''}`} style={{ '--hue': hue } as CSSProperties}>
          <i style={cur?.cover ? { backgroundImage: `url("${cur.cover}")` } : undefined} />
        </div>
        <div className="carol-meta">
          <b>{cur ? cur.title : SONGS.length ? '곡을 불러오는 중…' : '곡이 아직 없어요'}</b>
          <span>{cur ? (cur.composer ? `🎼 ${cur.composer}` : 'AX 팀원 작곡') : SONGS.length ? '' : '팀원들의 캐롤을 기다리는 중 🎄'}</span>
          {cur && len > 0 && (
            <div className="carol-progress">
              <div className="bar">
                <i style={{ width: `${Math.min(100, (pos / len) * 100)}%` }} />
              </div>
              <span>
                {mmss(pos)} / {mmss(len)}
              </span>
            </div>
          )}
        </div>
      </div>
      {mySong && (
        <div className="carol-mine">
          <button className="ghost small" onClick={() => setMinePaused((v) => !v)}>
            {minePaused ? '▶ 재생' : '⏸ 멈춤'}
          </button>
          <button className="ghost small" onClick={() => pick(nextOf(mySong.file))}>
            ⏭ 다음 곡
          </button>
          <button className="ghost small" onClick={backToRadio}>
            📻 라디오로 돌아가기
          </button>
        </div>
      )}
      {blocked && !muted && air && !mySong && (
        <button className="ghost small carol-play" onClick={playNow}>
          ▶ 눌러서 같이 듣기
        </button>
      )}
      {!mySong && air?.next && air.next.file !== air.song.file && (
        <p className="carol-next">
          다음 곡 · {air.next.title}
          {air.next.composer && <span> — {air.next.composer}</span>}
        </p>
      )}
      {SONGS.length > 0 && (
        <button className="carol-list-toggle" onClick={() => setListOpen((v) => !v)}>
          {listOpen ? '플레이리스트 접기 ▴' : `🎵 플레이리스트 ${SONGS.length}곡 ▾`}
        </button>
      )}
      {listOpen && <p className="carol-list-hint">🎧 곡을 누르면 마을 라디오와 따로, 나만 들어요</p>}
      {listOpen && (
        <ol className="carol-list">
          {SONGS.map((s) => (
            <li
              key={s.file}
              className={cur?.file === s.file ? 'on' : ''}
              role="button"
              tabIndex={0}
              onClick={() => pick(s.file)}
              onKeyDown={(e) => e.key === 'Enter' && pick(s.file)}
              title="나만 듣기"
            >
              {s.cover ? <img className="thumb" src={s.cover} alt="" loading="lazy" /> : <span className="dot" style={{ '--hue': labelHue(s.title) } as CSSProperties} />}
              <span className="t">
                {s.title}
                {s.composer && <em>{s.composer}</em>}
              </span>
              <span className="d">{durations[s.file] ? mmss(durations[s.file]) : ''}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="carol-foot">{mySong ? '🎧 나만 듣는 동안엔 어디서든 같은 크기로 들려요' : '🔥 마을 어디서든 잔잔하게 · 불가에 가까울수록 크게'}</p>
    </div>
    </>
  )
}
