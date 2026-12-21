// Khung Giám đốc: cùng thanh trên với Hồ sơ học viên, bốn trang riêng. Không phải Giám đốc thì về trang chủ (máy chủ cũng chặn 403).
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { Loading } from '../core/components/bits'
import { LoginPage } from '../core/LoginPage'
import { useSession } from '../core/session'
import { ThongBao } from '../core/shell/ThongBao'
import { TIN_HE_THONG } from '../core/shell/tinHeThong'
import { useCuonToiTab } from '../core/shell/useCuonToiTab'
import { TopBar } from '../ho-so/TopBar'
import { useLaGiamDoc } from './api'
import './giam-doc.css'
import { DanhSachPage } from './pages/DanhSach'
import { DoanhThuPage } from './pages/DoanhThu'
import { HocVienPage } from './pages/HocVien'
import { KiemSoatPage } from './pages/KiemSoat'
import { ToanCanhPage } from './pages/ToanCanh'

const TRANG = [['', 'Toàn cảnh'], ['/doanh-thu', 'Doanh thu'], ['/hoc-vien', 'Học viên'], ['/kiem-soat', 'Kiểm soát']] as const

export function GiamDocApp() {
  const { hasToken } = useSession()
  const duoc = useLaGiamDoc()
  const nav = useNavigate()
  const cur = useLocation().pathname.replace(/^\/giam-doc/, '').replace(/\/$/, '')
  const hang = useCuonToiTab<HTMLDivElement>(cur)
  if (!hasToken) return <LoginPage />
  if (duoc === undefined) return <Loading label="Đang mở…" />
  if (!duoc) return <Navigate to="/" replace />
  return (
    <>
      <TopBar />
      <ThongBao heThong={TIN_HE_THONG} daDangNhap />
      <main className="wrap">
        <div ref={hang} className="seg sub-seg gd-tab" role="tablist">
          {TRANG.map(([p, t]) => <button key={p} type="button" role="tab" aria-selected={cur === p} className={cur === p ? 'on' : ''} onClick={() => nav('/giam-doc' + p)}>{t}</button>)}
        </div>
        <Routes>
          <Route index element={<ToanCanhPage />} />
          <Route path="doanh-thu" element={<DoanhThuPage />} />
          <Route path="hoc-vien" element={<HocVienPage />} />
          <Route path="kiem-soat" element={<KiemSoatPage />} />
          <Route path="danh-sach/:ma" element={<DanhSachPage />} />
          <Route path="*" element={<Navigate to="/giam-doc" replace />} />
        </Routes>
      </main>
    </>
  )
}
