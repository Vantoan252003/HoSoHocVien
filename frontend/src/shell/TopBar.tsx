// Thanh trên: giống renderTop của bản gốc (tên web · đổi vai · ngày · người đăng nhập).
import dayjs from 'dayjs'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSession } from '../session'
import { Ava } from './Ava'
import { ROLE_ORDER, ROLE_SHORT } from './tabs'

const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']

export function Brand({ phu = 'Team GV Sửa Bài Piano Online' }: { phu?: string }) {
  return <div className="brand"><b>Hồ sơ học viên</b><span>{phu}</span></div>
}

export function TopFrame({ children }: { children: ReactNode }) {
  return <header className="top"><div className="top-in">{children}</div></header>
}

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
  const { meta, day, setDay } = useSession()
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
