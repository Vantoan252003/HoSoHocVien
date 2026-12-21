// Đăng ký ca: khung chung giống bản gốc (renderTop + .mock + main#app + #toast).
// Đăng nhập dùng chung phiên với Hồ sơ học viên: vào một bên rồi bấm sang bên kia không phải nhập lại.
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { ApiError, api } from '../core/api/client'
import { VAI_RIENG } from '../core/api/types'
import { Loading } from '../core/components/bits'
import { useSession } from '../core/session'
import { Ava, useAvaDs } from '../core/shell/Ava'
import { ThongBao } from '../core/shell/ThongBao'
import { TIN_HE_THONG } from '../core/shell/tinHeThong'
import { useCuonToiTab } from '../core/shell/useCuonToiTab'
import { useTuan, type Tuan } from './api'
import { CaLogin } from './CaLogin'
import { batMay, laKhoangKq, moTab, napDuLieu, napTuan, nhacCB, nhanKhoang, soViecCB, tinMock } from './goc/may.js'
import { baoDoi, useDuLieu, useMayDoi } from './goc/noi'
import { DangKy } from './pages/DangKy'
import { DoPhu } from './pages/DoPhu'
import { DoiGio } from './pages/DoiGio'
import { MaDangNhap } from './pages/MaDangNhap'
import { NhatKy } from './pages/NhatKy'
import { QuyTrinh } from './pages/QuyTrinh'
import { ThamQuyen } from './pages/ThamQuyen'
import { ngheToast, toast } from './toast'
import { TuanCtx, useTuanDangXem } from './tuan'

/** Tab theo đúng thứ tự gốc (VAI / VAI_GV). Đường dẫn: /dang-ky-ca/<slug> */
const VAI: [string, string, string][] = [
  ['phu', 'Độ phủ', 'do-phu'], ['yc', 'Đổi giờ', 'doi-gio'], ['lich', 'Lịch làm', 'lich-lam'], ['td', 'Kết quả đội', 'ket-qua-doi'],
  ['vp', 'Vi phạm', 'vi-pham'], ['cb', 'Cấp bậc', 'cap-bac'], ['quyen', 'Thẩm quyền', 'tham-quyen'], ['ma', 'Mã đăng nhập', 'ma-dang-nhap'], ['log', 'Nhật ký', 'nhat-ky'],
  ['qt', 'Quy trình', 'quy-trinh'],
]
const VAI_GV: [string, string, string][] = [['dk', 'Đăng ký', 'dang-ky'], ['lich', 'Lịch làm', 'lich-lam'], ['kq', 'Kết quả', 'ket-qua'], ['qt', 'Quy trình', 'quy-trinh']]
/** Tab do bộ máy bản gốc vẽ (goc/may.js); các tab khác React vẽ (pages/) */
const TAB_MAY = new Set(['lich', 'kq', 'td', 'vp', 'cb'])

function Top({ dsTab, cur }: { dsTab: [string, string, string][]; cur: string }) {
  const { user, logout } = useSession()
  const nav = useNavigate()
  const { tuan, datTuan } = useTuanDangXem()
  const q = useTuan(tuan).data
  const laQl = user?.shiftRole === 'ql'
  useMayDoi()
  const hangTab = useCuonToiTab<HTMLDivElement>(cur)
  const qNay = useTuan(laQl && q && q.tuanNay !== q.tuan ? q.tuanNay : tuan).data // 16/12: yêu cầu vào ca sớm nằm ở tuần đang chạy
  // 19/12: số chờ duyệt gồm cả Xin nghỉ sớm (đề xuất BÍ THƯ cho Q8)
  const cho = (x?: Tuan) => (x?.ds || []).filter((g) => g.yc).length + (x?.nghiSomCho?.length || 0)
  const soYc = laQl ? cho(q) + (qNay && q && qNay.tuan !== q.tuan ? cho(qNay) : 0) : 0
  const soCb = laQl ? soViecCB() : 0
  const doiTuan = (n: number) => {
    if (!q) return
    const d = new Date(q.tuan + 'T00:00:00Z')
    d.setUTCDate(d.getUTCDate() + 7 * n)
    datTuan(d.toISOString().slice(0, 10))
  }
  return (
    <header className="top"><div className="top-in" id="top">
      <div className="brand"><b>Đăng ký ca</b><span>Team GV Sửa Bài Piano Online</span></div>
      <div ref={hangTab} className="seg" role="group" aria-label="Mục">{dsTab.map(([k, t, slug]) => (
        <button key={k} data-tab={k} aria-pressed={cur === k} onClick={() => nav('/dang-ky-ca/' + slug)}>{t}{k === 'yc' && soYc ? <span className="n-tab">{soYc}</span> : k === 'cb' && soCb ? <span className="n-tab">{soCb}</span> : null}</button>
      ))}</div>
      {laKhoangKq(cur) ? <div className="week"><span className="lbl num">{nhanKhoang()}</span></div> : (
        <div className="week">
          <button className="icon-btn" data-wk aria-label="Tuần trước" onClick={() => doiTuan(-1)}>‹</button>
          <span className="lbl num">Tuần {q?.ten || '…'}</span>
          <button className="icon-btn" data-wk aria-label="Tuần sau" onClick={() => doiTuan(1)}>›</button>
        </div>
      )}
      {user && (
        <div className="who-me">
          <button type="button" className="ava-nut" data-ava-mo={user.name} title="Chọn ava" aria-label="Chọn ava"><Ava ten={user.name} px={30} /></button>
          <b>{user.name}{laQl ? ' · Quản lý' : ''}</b>
          {user.role && !VAI_RIENG[user.role] && <Link className="link-btn" to="/">Hồ sơ học viên →</Link>}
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

function Khung({ children, top, nhac }: { children: ReactNode; top: ReactNode; nhac?: boolean }) {
  useMayDoi()
  const nav = useNavigate()
  const tin = tinMock()
  const nh = nhac ? nhacCB() : ''
  return (
    <>
      {top}
      {/* 15/12 thầy: "sao mục thông báo ko liên thông qua bên đki ca nữa?" ⇒ cùng một dải như web Hồ sơ: tin quản lý, không có thì tin hệ thống chung; số giả thì thêm vào danh sách */}
      <ThongBao heThong={tin ? [...TIN_HE_THONG, { txt: tin, muc: 'thuong' }] : TIN_HE_THONG} daDangNhap lop="mock" />
      <main id="app">
        {nh && <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: nh }} onClick={(e) => { if ((e.target as HTMLElement).closest('[data-tab="cb"]')) nav('/dang-ky-ca/cap-bac') }} />}
        {children}
      </main>
      <Toast />
    </>
  )
}

const TRANG: Record<string, () => ReactNode> = {
  dk: () => <DangKy />, phu: () => <DoPhu />, yc: () => <DoiGio />, ma: () => <MaDangNhap />, log: () => <NhatKy />, quyen: () => <ThamQuyen />, qt: () => <QuyTrinh />,
}

/** Khung cho bộ máy bản gốc vẽ (display: contents để các thẻ nằm thẳng trong lưới main như bản gốc) */
function TrangMay({ tab }: { tab: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => { moTab(ref.current, tab); return () => moTab(null, tab) }, [tab])
  return <div ref={ref} style={{ display: 'contents' }} />
}

function TabReact({ tab, children }: { tab: string; children: ReactNode }) {
  useEffect(() => { moTab(null, tab) }, [tab])
  return <>{children}</>
}

function TrangTab({ dsTab }: { dsTab: [string, string, string][] }) {
  const { slug } = useParams()
  const t = dsTab.find((x) => x[2] === slug)
  if (!t) return <Navigate to={'/dang-ky-ca/' + dsTab[0][2]} replace />
  const k = t[0]
  return (
    <Khung top={<Top dsTab={dsTab} cur={k} />} nhac={!TAB_MAY.has(k)}>
      {TAB_MAY.has(k) ? <TrangMay key={k} tab={k} /> : <TabReact tab={k}>{TRANG[k]()}</TabReact>}
    </Khung>
  )
}

/** Bật bộ máy bản gốc khi vào Đăng ký ca: nạp dữ liệu máy chủ (Kết quả, vi phạm, cấp bậc, ghi chú, ava) và lịch tuần */
function MayCa({ dsTab }: { dsTab: [string, string, string][] }) {
  const { user } = useSession()
  const qc = useQueryClient()
  const nav = useNavigate()
  const { tuan } = useTuanDangXem()
  const du = useDuLieu().data
  const ava = useAvaDs()
  const q = useTuan(tuan).data
  const qNay = useTuan(q && q.tuanNay !== q.tuan ? q.tuanNay : null).data
  const dsRef = useRef(dsTab)
  dsRef.current = dsTab
  const ten = user?.name || ''
  const vai = user?.shiftRole === 'ql' ? 'ql' : 'gv'
  useEffect(() => batMay({
    goi: (path, body) => api(path, { body }).catch((e: unknown) => { toast(e instanceof ApiError ? e.message : 'Chưa lưu được, thử lại sau.'); return null }),
    lamMoi: () => { qc.invalidateQueries({ queryKey: ['ca'] }); qc.invalidateQueries({ queryKey: ['ava'] }) },
    diTab: (k) => { const t = dsRef.current.find((x) => x[0] === k); if (t) nav('/dang-ky-ca/' + t[2]) },
    doi: baoDoi,
    toast,
  }, { ten, vai }), [ten, vai, qc, nav])
  useEffect(() => { if (du) napDuLieu(du) }, [du, ava])
  useEffect(() => { if (qNay && q && qNay.tuan !== q.tuan) napTuan(qNay, false) }, [qNay, q])
  useEffect(() => { if (q) napTuan(q, true) }, [q])
  return null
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
      <MayCa dsTab={dsTab} />
      <Routes>
        <Route path=":slug" element={<TrangTab dsTab={dsTab} />} />
        <Route path="*" element={<Navigate to={dsTab[0][2]} replace />} />
      </Routes>
    </TuanCtx.Provider>
  )
}
