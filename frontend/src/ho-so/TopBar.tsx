// Thanh trên: giống renderTop của bản gốc (tên web · đổi vai · ngày · người đăng nhập).
import { useMeta } from './api'
import dayjs from 'dayjs'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { fmt } from '../core/lib/format'
import { useSession } from '../core/session'
import { Ava } from '../core/shell/Ava'
import { Brand, TopFrame } from '../core/shell/Khung'
import { useLaGiamDoc } from '../giam-doc/api'
import { ROLE_ORDER, ROLE_SHORT } from './tabs'

const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']

function DoiVai() {
  const { role, setRole, isQl } = useSession()
  const nav = useNavigate()
  const giamDoc = useLaGiamDoc()
  const dangGD = useLocation().pathname.startsWith('/giam-doc')
  if (!isQl) return null
  return (
    <div className="seg" role="group" aria-label="Vai">
      {giamDoc && <button type="button" className={dangGD ? 'on' : ''} onClick={() => nav('/giam-doc')}>Giám đốc</button>}
      {ROLE_ORDER.map((r) => (
        <button key={r} type="button" className={role === r && !dangGD ? 'on' : ''} onClick={() => { setRole(r); nav('/') }}>
          {ROLE_SHORT[r]}
        </button>
      ))}
    </div>
  )
}

function Ngay() {
  const { day, setDay } = useSession()
  const meta = useMeta()
  const dangGD = useLocation().pathname.startsWith('/giam-doc') // trang Giám đốc luôn là số hôm nay, không đổi ngày
  if (!meta || dangGD) return null
  const cur = day || meta.realToday
  const d = dayjs(cur)
  const move = (n: number) => {
    const x = d.add(n, 'day').format('YYYY-MM-DD')
    setDay(x === meta.realToday ? null : x)
  }
  return (
    <div className="ngay" title="Đổi ngày để thử xem danh sách nhắc thay đổi thế nào">
      {meta.allowDateTravel && <button type="button" onClick={() => move(-1)} aria-label="Hôm trước">‹</button>}
      <b>{THU[d.day()]} {fmt(d.format('YYYY-MM-DD'))}</b>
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
          {user.shiftRole && <Link className="lk" to="/dang-ky-ca">Đăng ký ca →</Link>}
          <button type="button" className="lk" onClick={logout}>Đăng xuất</button>
        </div>
      )}
    </TopFrame>
  )
}
