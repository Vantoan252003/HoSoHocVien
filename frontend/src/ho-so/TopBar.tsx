// Thanh trên: giống renderTop của bản gốc (tên web · đổi vai · ngày · người đăng nhập).
import { useMeta } from './api'
import dayjs from 'dayjs'
import { useNavigate } from 'react-router-dom'
import { useSession } from '../core/session'
import { Ava } from '../core/shell/Ava'
import { Brand, TopFrame } from '../core/shell/Khung'
import { ROLE_ORDER, ROLE_SHORT } from './tabs'

const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']

function DoiVai() {
  const { role, setRole, isQl } = useSession()
  const nav = useNavigate()
  if (!isQl) return null
  return (
    <div className="seg" role="group" aria-label="Vai">
      {ROLE_ORDER.map((r) => (
        <button key={r} type="button" className={role === r ? 'on' : ''} onClick={() => { setRole(r); nav('/') }}>
          {ROLE_SHORT[r]}
        </button>
      ))}
    </div>
  )
}

function Ngay() {
  const { day, setDay } = useSession()
  const meta = useMeta()
  if (!meta) return null
  const cur = day || meta.realToday
  const d = dayjs(cur)
  const move = (n: number) => {
    const x = d.add(n, 'day').format('YYYY-MM-DD')
    setDay(x === meta.realToday ? null : x)
  }
  return (
    <div className="ngay" title="Đổi ngày để thử xem danh sách nhắc thay đổi thế nào">
      {meta.allowDateTravel && <button type="button" onClick={() => move(-1)} aria-label="Hôm trước">‹</button>}
      <b>{THU[d.day()]} {d.format('DD/MM/YYYY')}</b>
      {meta.allowDateTravel && <button type="button" onClick={() => move(1)} aria-label="Hôm sau">›</button>}
      {day && <a onClick={() => setDay(null)}>về hôm nay</a>}
    </div>
  )
}

export function TopBar() {
  const { user, logout } = useSession()
  return (
    <TopFrame>
      <Brand />
      <DoiVai />
      <Ngay />
      {user && (
        <div className="ai-dn">
          <Ava ten={user.name} px={28} />
          <b>{user.name}</b>
          {/* "Đăng ký ca →": hiện khi Đăng ký ca có trong bản mới (bước 5 của docs/doi-chieu-ban-goc.md) */}
          <button type="button" className="lk" onClick={logout}>Đăng xuất</button>
        </div>
      )}
    </TopFrame>
  )
}
