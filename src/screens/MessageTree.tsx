import { useCallback, useEffect, useState } from 'react'
import { api, type DayDigest, type TreeDay, type TreeJournal } from '../api'

// 🎄 메시지 트리. 매일 바뀌는 질문에 한 줄씩 답을 걸고, 서로의 답에 ❤️ 를 누른다.
// 오늘 답은 언제든 고칠 수 있고, 지난 날짜는 읽기만 한다.
// 📖 엘프 일지 탭: 지난 날마다 엘프가 정리한 일지 한 장씩, 최신순으로 쌓인다.

const MAX = 140
const CARD_TONES = ['red', 'gold', 'green', 'cream', 'blue']

const dayLabel = (day: string, today: string) => {
  if (day === today) return '오늘'
  const d = new Date(`${day}T00:00:00Z`)
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`
}
const WEEK = ['일', '월', '화', '수', '목', '금', '토']
const fullDay = (day: string) => {
  const d = new Date(`${day}T00:00:00Z`)
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 (${WEEK[d.getUTCDay()]})`
}

export function MessageTree({ onChange }: { onChange: () => void }) {
  const [view, setView] = useState<'tree' | 'journal'>('tree')
  const [pages, setPages] = useState(0) // 쌓인 일지 수 (탭 옆에 보여 준다)
  const [goDay, setGoDay] = useState<string | undefined>(undefined)
  useEffect(() => {
    api
      .treeJournal()
      .then((j) => setPages(j.days.length))
      .catch(() => {})
  }, [])
  return (
    <div className="panel tree">
      <div className="tree-tabs" role="tablist">
        <button role="tab" aria-selected={view === 'tree'} className={view === 'tree' ? 'on' : ''} onClick={() => setView('tree')}>
          🎄 메시지 트리
        </button>
        <button role="tab" aria-selected={view === 'journal'} className={view === 'journal' ? 'on' : ''} onClick={() => setView('journal')}>
          📖 엘프 일지{pages > 0 && <em>{pages}</em>}
        </button>
      </div>
      {view === 'tree' ? (
        <Tree key={goDay ?? 'today'} startDay={goDay} onChange={onChange} pages={pages} openJournal={() => setView('journal')} />
      ) : (
        <Journal
          openDay={(day) => {
            setGoDay(day)
            setView('tree')
          }}
        />
      )}
    </div>
  )
}

function Tree({ startDay, onChange, pages, openJournal }: { startDay?: string; onChange: () => void; pages: number; openJournal: () => void }) {
  const [data, setData] = useState<TreeDay | null>(null)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async (day?: string) => {
    try {
      const d = await api.tree(day)
      setData(d)
      setDraft(d.day === d.today ? (d.messages.find((m) => m.mine)?.body ?? '') : '')
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }, [])

  useEffect(() => {
    void load(startDay)
  }, [load, startDay])

  if (!data) return <div className="center">{error || '불러오는 중…'}</div>

  const isToday = data.day === data.today
  const mine = data.messages.find((m) => m.mine)
  const idx = data.days.indexOf(data.day)
  const older = data.days[idx + 1]
  const newer = idx > 0 ? data.days[idx - 1] : undefined

  const post = async (text: string) => {
    setBusy(true)
    try {
      await api.postTree(text)
      await load()
      onChange()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const heart = async (id: number) => {
    // 먼저 화면을 바꾸고, 서버 결과로 맞춘다
    setData({ ...data, messages: data.messages.map((m) => (m.id === id ? { ...m, liked: !m.liked, hearts: m.hearts + (m.liked ? -1 : 1) } : m)) })
    try {
      await api.heart(id)
    } catch {
      void load(data.day)
    }
  }

  return (
    <>
      <div className="tree-head">
        <button className="ghost small" disabled={!older} onClick={() => older && load(older)} aria-label="이전 날">
          ‹
        </button>
        <span className="tree-day">{dayLabel(data.day, data.today)}</span>
        <button className="ghost small" disabled={!newer} onClick={() => newer && load(newer)} aria-label="다음 날">
          ›
        </button>
      </div>
      <h2 className="tree-q">
        <span>🎄 오늘의 질문</span>
        {data.question}
      </h2>

      {isToday && (
        <form
          className="tree-write"
          onSubmit={(e) => {
            e.preventDefault()
            if (draft.trim()) void post(draft)
          }}
        >
          <input value={draft} maxLength={MAX} placeholder="한 줄로 답을 걸어 주세요" onChange={(e) => setDraft(e.target.value)} />
          <button className="primary" disabled={busy || !draft.trim() || draft.trim() === mine?.body}>
            {mine ? '고치기' : '트리에 걸기 🎄'}
          </button>
          {mine && (
            <button type="button" className="ghost small" disabled={busy} onClick={() => post('')}>
              떼기
            </button>
          )}
        </form>
      )}
      {isToday && <p className="muted small">하루에 한 장, 이름과 함께 걸려요. 내일이 되면 새 질문이 열려요.</p>}
      {isToday && pages > 0 && (
        <button className="tree-journal-cta" onClick={openJournal}>
          📖 엘프가 지난 트리를 일지로 정리하고 있어요 · <b>{pages}일치 쌓임</b> · 보러 가기 ›
        </button>
      )}

      {!isToday && data.messages.length > 0 && <Digest key={data.day} day={data.day} />}

      {isToday && data.waiting && <Waiting names={data.waiting} day={data.day} />}

      {data.messages.length === 0 ? (
        <p className="tree-empty">{isToday ? '아직 아무도 안 걸었어요. 첫 오너먼트를 걸어 보세요! ✨' : '이날은 걸린 답이 없어요'}</p>
      ) : (
        <div className="tree-cards">
          {data.messages.map((m, i) => (
            <article key={m.id} className={`tree-card ${CARD_TONES[i % CARD_TONES.length]} ${m.mine ? 'mine' : ''}`}>
              <p>{m.body}</p>
              <footer>
                <span>— {m.name}</span>
                <button className={`heart ${m.liked ? 'on' : ''}`} onClick={() => heart(m.id)} disabled={m.mine} title={m.mine ? '내 답이에요' : '좋아요'}>
                  {m.liked ? '❤️' : '🤍'} {m.hearts || ''}
                </button>
              </footer>
            </article>
          ))}
        </div>
      )}
      {error && <p className="error">{error}</p>}
    </>
  )
}

// 🧝 아직 안 건 사람: 이름을 불러 주되 다정하게 (날마다 멘트가 바뀐다)
const NUDGES = [
  '엘프가 오너먼트를 들고 기다리고 있어요… 한 줄이면 충분해요! 🧝',
  '트리 가지가 아직 비어 있어요. 딱 한 줄만 걸어 주세요 🙏',
  '기다리는 중… 아직도 기다리는 중… 🥺 (계속 기다릴 거예요)',
  '바쁘시면 이모지 하나라도 괜찮아요. 엘프는 다 좋아해요 ✨',
  '오늘 트리가 완성되려면 이분들의 한 줄이 꼭 필요해요! 🎄',
  '루돌프가 코를 반짝이며 쳐다보고 있어요… 🦌',
]
function Waiting({ names, day }: { names: string[]; day: string }) {
  if (names.length === 0) return <p className="tree-waiting all">🎉 오늘은 모두 트리에 걸었어요! 엘프가 신나서 춤추는 중이에요</p>
  const nudge = NUDGES[Number(day.replace(/\D/g, '')) % NUDGES.length]
  return (
    <aside className="tree-waiting">
      <b>🔔 아직 기다리는 중 · {names.length}명</b>
      <p>{nudge}</p>
      <div className="tree-waiting-names">
        {names.map((n) => (
          <span key={n}>{n}님</span>
        ))}
      </div>
    </aside>
  )
}

/** 🧝 일지 한 장의 내용: 헤드라인 · 요약 · 그날의 한 줄 · 키워드 */
function DigestBody({ d }: { d: DayDigest }) {
  return (
    <>
      {d.title && <h3 className="dg-title">{d.title}</h3>}
      {d.glance && <p className="dg-glance">📊 {d.glance}</p>}
      <p>{d.summary}</p>
      {d.picks.length > 0 && (
        <ul className="dg-picks">
          {d.picks.map((p) => (
            <li key={p.name}>
              “{p.line}” <span>— {p.name}님</span>
            </li>
          ))}
        </ul>
      )}
      {d.keywords.length > 0 && (
        <div className="tags">
          {d.keywords.map((k) => (
            <span key={k}>#{k}</span>
          ))}
        </div>
      )}
    </>
  )
}

const Typing = () => (
  <p className="iv-typing">
    <i />
    <i />
    <i />
  </p>
)

/** 🤖 지난 날의 엘프 정리 (트리에서 지난 날짜를 볼 때). 처음 여는 사람 화면에서 쓰이는 동안은 "정리하는 중", 누가 쓰는 중이면 잠깐 뒤 다시 본다 */
function Digest({ day }: { day: string }) {
  const [state, setState] = useState<DayDigest | 'loading' | null>('loading')
  useEffect(() => {
    let alive = true
    let timer = 0
    const get = async (tries: number) => {
      try {
        const r = await api.treeDigest(day)
        if (!alive) return
        if (r.digest) setState(r.digest)
        else if (r.pending && tries < 6) timer = window.setTimeout(() => void get(tries + 1), 4000)
        else setState(null)
      } catch {
        if (alive) setState(null)
      }
    }
    void get(0)
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [day])
  if (state === null) return null
  return (
    <aside className="tree-digest">
      <b>🧝 엘프의 하루 정리</b>
      {state === 'loading' ? <Typing /> : <DigestBody d={state} />}
    </aside>
  )
}

/** 📖 엘프 일지: 지난 날이 최신순으로 쌓인다. 아직 정리 안 된(또는 예전 방식) 날은 위에서부터 하나씩 채운다 */
function Journal({ openDay }: { openDay: (day: string) => void }) {
  const [j, setJ] = useState<TreeJournal | null>(null)
  const [writing, setWriting] = useState<string | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    let timer = 0
    const fill = async (data: TreeJournal) => {
      for (const d of data.days) {
        if (!alive) return
        if (!d.stale) continue
        setWriting(d.day)
        for (let tries = 0; tries < 6 && alive; tries++) {
          try {
            const r = await api.treeDigest(d.day)
            if (!alive) return
            if (r.digest) setJ((cur) => (cur ? { ...cur, days: cur.days.map((x) => (x.day === d.day ? { ...x, digest: r.digest, stale: false } : x)) } : cur))
            if (!r.pending) break
          } catch {
            break
          }
          await new Promise((ok) => (timer = window.setTimeout(ok, 4000)))
        }
      }
      if (alive) setWriting(null)
    }
    api
      .treeJournal()
      .then((data) => {
        if (!alive) return
        setJ(data)
        void fill(data)
      })
      .catch((e) => alive && setError((e as Error).message))
    return () => {
      alive = false
      window.clearTimeout(timer)
    }
  }, [])

  if (!j) return <div className="center">{error || '일지를 펼치는 중…'}</div>
  return (
    <div className="journal">
      <p className="muted small journal-intro">메시지 트리에 걸린 답을 엘프가 하루에 한 장씩 정리해요. 12월 내내 쌓여서 우리 팀 일기장이 돼요 🧝</p>
      <article className="jn-card today">
        <header>
          <span className="jn-day">오늘 · {fullDay(j.today)}</span>
          <span className="jn-count">{j.todayCount}명 참여 중</span>
        </header>
        <p className="jn-q">Q. {j.todayQuestion}</p>
        <p className="muted small">오늘 답들은 내일 엘프가 정리해서 여기에 붙여요 ✍️</p>
      </article>
      {j.days.length === 0 && <p className="tree-empty">아직 쌓인 일지가 없어요. 내일 첫 장이 올라와요!</p>}
      {j.days.map((d) => (
        <article key={d.day} className="jn-card">
          <header>
            <span className="jn-day">{fullDay(d.day)}</span>
            <span className="jn-count">{d.count}명 참여</span>
          </header>
          <p className="jn-q">Q. {d.question}</p>
          {d.digest ? <DigestBody d={d.digest} /> : writing === d.day || d.stale ? <Typing /> : <p className="muted small">이날은 정리가 없어요</p>}
          <button className="ghost small jn-open" onClick={() => openDay(d.day)}>
            이날 트리 보기 ›
          </button>
        </article>
      ))}
    </div>
  )
}
