import type { Me } from '../api'
import { Login } from './Login'
import { MessageTree } from './MessageTree'

// 📱 휴대폰으로 들어오면: 3D 마을은 열지 않고 메시지 트리만 (엘프 일지 포함).
// 마을 놀이(이동·눈싸움·썰매…)는 키보드가 있어야 해서 PC 안내만 한 줄.
export function PhoneHome({ me, onLogin, onLogout, onTreeChange }: { me: Me | null | undefined; onLogin: () => void; onLogout: () => void; onTreeChange: () => void }) {
  return (
    <div className="phone">
      <header className="topbar phone-top">
        <h1>
          Who is my <span className="ax">AX</span> Santa?
        </h1>
        {me && (
          <button className="ghost phone-out" onClick={onLogout}>
            나가기
          </button>
        )}
      </header>

      {me === undefined && <div className="panel">불러오는 중…</div>}
      {me === null && <Login onDone={onLogin} />}

      {me && (
        <>
          <p className="phone-note">🎄 휴대폰에서는 메시지 트리만 열려요. 마을에서 놀려면 PC로 들어와 주세요!</p>
          {me.guest ? (
            <div className="panel center">👀 게스트는 메시지 트리를 쓸 수 없어요. 마을 구경은 PC에서 해 주세요.</div>
          ) : (
            <div className="modal phone-modal">
              <MessageTree onChange={onTreeChange} />
            </div>
          )}
        </>
      )}
    </div>
  )
}
