// Đăng ký ca: khung chung giống bản gốc (renderTop + .mock + main#app + #toast).
// Đăng nhập dùng chung phiên với Hồ sơ học viên: vào một bên rồi bấm sang bên kia không phải nhập lại.
import { useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { Loading } from '../core/components/bits'
import { useSession } from '../core/session'
import { Ava } from '../core/shell/Ava'
import { ThongBao } from '../core/shell/ThongBao'
import { useTuan } from './api'
import { CaLogin } from './CaLogin'
import { ChuaCo } from './pages/ChuaCo'
import { DangKy } from './pages/DangKy'
import { DoPhu } from './pages/DoPhu'
import { DoiGio } from './pages/DoiGio'
import { MaDangNhap } from './pages/MaDangNhap'
import { NhatKy } from './pages/NhatKy'
import { ThamQuyen } from './pages/ThamQuyen'
import { ngheToast } from './toast'
import { TuanCtx, useTuanDangXem } from './tuan'

/** Tab theo đúng thứ tự gốc (VAI / VAI_GV). Đường dẫn: /dang-ky-ca/<slug> */
const VAI: [string, string, string][] = [
  ['phu', 'Độ phủ', 'do-phu'], ['yc', 'Đổi giờ', 'doi-gio'], ['lich', 'Lịch làm', 'lich-lam'], ['td', 'Kết quả đội', 'ket-qua-doi'],
  ['vp', 'Vi phạm', 'vi-pham'], ['cb', 'Cấp bậc', 'cap-bac'], ['quyen', 'Thẩm quyền', 'tham-quyen'], ['ma', 'Mã đăng nhập', 'ma-dang-nhap'], ['log', 'Nhật ký', 'nhat-ky'],
]
const VAI_GV: [string, string, string][] = [['dk', 'Đăng ký', 'dang-ky'], ['lich', 'Lịch làm', 'lich-lam'], ['kq', 'Kết quả', 'ket-qua']]
/** Dòng dưới thanh trên (.mock): tin hệ thống của dải THÔNG BÁO khi quản lý chưa có thông báo nào */
const TIN_CA = [{ txt: 'Bản mới đang làm thử: lịch đăng ký lưu ở máy chủ trên máy này, không đọc hay ghi vào sheet Đăng ký ca thật.', muc: 'thuong' as const }]

function Top({ dsTab, cur }: { dsTab: [string, string, string][]; cur: string }) {
  const { user, logout } = useSession()
  const nav = useNavigate()
  const { tuan, datTuan } = useTuanDangXem()
  const q = useTuan(tuan).data
  const laQl = user?.shiftRole === 'ql'
  const soYc = laQl ? (q?.ds || []).filter((x) => x.yc).length : 0
  const doiTuan = (n: number) => {
    if (!q) return
    const d = new Date(q.tuan + 'T00:00:00Z')
    d.setUTCDate(d.getUTCDate() + 7 * n)
    datTuan(d.toISOString().slice(0, 10))
  }
  return (
    <header className="top"><div className="top-in" id="top">
      <div className="brand"><b>Đăng ký ca</b><span>Team GV Sửa Bài Piano Online</span></div>
      <div className="seg" role="group" aria-label="Mục">{dsTab.map(([k, t, slug]) => (
        <button key={k} data-tab={k} aria-pressed={cur === k} onClick={() => nav('/dang-ky-ca/' + slug)}>{t}{k === 'yc' && soYc ? <span className="n-tab">{soYc}</span> : null}</button>
      ))}</div>
      <div className="week">
        <button className="icon-btn" data-wk aria-label="Tuần trước" onClick={() => doiTuan(-1)}>‹</button>
        <span className="lbl num">Tuần {q?.ten || '…'}</span>
        <button className="icon-btn" data-wk aria-label="Tuần sau" onClick={() => doiTuan(1)}>›</button>
      </div>
      {user && (
        <div className="who-me">
          <button type="button" className="ava-nut" title="Chọn ava của bạn" aria-label="Chọn ava"><Ava ten={user.name} px={30} /></button>
          <b>{user.name}{laQl ? ' · Quản lý' : ''}</b>
          {user.role && <Link className="link-btn" to="/">Hồ sơ học viên →</Link>}
          <button className="link-btn" id="logout" onClick={logout}>Đăng xuất</button>
        </div>
      )}
    </div></header>
  )
}

function Toast() {
  const [t, datT] = useState<string | null>(null)
  useEffect(() => { ngheToast(datT); return () => ngheToast(() => {}) }, [])
  return <div className="toast" id="toast" hidden={!t}>{t}</div>
}

function Khung({ children, top }: { children: ReactNode; top: ReactNode }) {
  return (
    <>
      {top}
      <ThongBao heThong={TIN_CA} daDangNhap lop="mock" />
      <main id="app">{children}</main>
      <Toast />
    </>
  )
}

const TRANG: Record<string, () => ReactNode> = {
  dk: () => <DangKy />, phu: () => <DoPhu />, yc: () => <DoiGio />, ma: () => <MaDangNhap />, log: () => <NhatKy />, quyen: () => <ThamQuyen />,
  lich: () => <ChuaCo ten="Lịch làm" />, kq: () => <ChuaCo ten="Kết quả" />, td: () => <ChuaCo ten="Kết quả đội" />,
  vp: () => <ChuaCo ten="Vi phạm" />, cb: () => <ChuaCo ten="Cấp bậc" />,
}

function TrangTab({ dsTab }: { dsTab: [string, string, string][] }) {
  const { slug } = useParams()
  const t = dsTab.find((x) => x[2] === slug)
  if (!t) return <Navigate to={'/dang-ky-ca/' + dsTab[0][2]} replace />
  return <Khung top={<Top dsTab={dsTab} cur={t[0]} />}>{TRANG[t[0]]()}</Khung>
}

export function CaApp() {
  const { hasToken, user } = useSession()
  const [tuan, datTuan] = useState<string | null>(null)
  useEffect(() => { // tên tab trình duyệt như bản gốc; rời công cụ thì trả lại tên Hồ sơ
    const cu = document.title
    document.title = 'Đăng ký ca Team Sửa Bài'
    return () => { document.title = cu }
  }, [])
  if (!hasToken) return <><header className="top"><div className="top-in" id="top"><div className="brand"><b>Đăng ký ca</b><span>Team GV Sửa Bài Piano Online</span></div></div></header><main id="app"><CaLogin /></main><Toast /></>
  if (!user) return <Loading label="Đang mở…" />
  if (!user.shiftRole) return <><header className="top"><div className="top-in" id="top"><div className="brand"><b>Đăng ký ca</b><span>Team GV Sửa Bài Piano Online</span></div></div></header><main id="app"><CaLogin khongCo /></main><Toast /></>
  const dsTab = user.shiftRole === 'ql' ? VAI : VAI_GV
  return (
    <TuanCtx.Provider value={{ tuan, datTuan }}>
      <Routes>
        <Route path=":slug" element={<TrangTab dsTab={dsTab} />} />
        <Route path="*" element={<Navigate to={dsTab[0][2]} replace />} />
      </Routes>
    </TuanCtx.Provider>
  )
}
