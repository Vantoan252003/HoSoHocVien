// Các trang của Hồ sơ học viên (đường dẫn giữ như cũ để tiện ích Trợ lý mở thẳng được).
import { Navigate, Route } from 'react-router-dom'
import { AppLayout } from './AppLayout'
import { ApprovalsPage } from './pages/ApprovalsPage'
import { BulkPage } from './pages/BulkPage'
import { NewEnrollmentPage } from './pages/NewEnrollmentPage'
import { OverviewPage } from './pages/OverviewPage'
import { ProductsPage } from './pages/ProductsPage'
import { ReservationsPage } from './pages/ReservationsPage'
import { StudentPage } from './pages/StudentPage'
import { StudentsPage } from './pages/StudentsPage'
import { TasksPage } from './pages/TasksPage'
import { QuyTrinhPage } from './pages/QuyTrinhPage'
import { HuongDanPage } from './pages/HuongDanPage'
import { DonPage } from './pages/DonPage'
import { StaffPage } from '../core/nhan-su/StaffPage'

export const hoSoRoutes = (home: string) => (
  <Route element={<AppLayout />}>
    <Route path="/viec" element={<TasksPage />} />
    <Route path="/duyet" element={<ApprovalsPage />} />
    <Route path="/bao-luu" element={<ReservationsPage />} />
    <Route path="/ho-so-moi" element={<NewEnrollmentPage />} />
    <Route path="/hoc-vien" element={<StudentsPage />} />
    <Route path="/hoc-vien/:sid" element={<StudentPage />} />
    <Route path="/tong-quan" element={<OverviewPage />} />
    <Route path="/cong-ngay" element={<BulkPage />} />
    <Route path="/nhan-su" element={<StaffPage />} />
    <Route path="/san-pham" element={<ProductsPage />} />
    <Route path="/quy-trinh" element={<QuyTrinhPage />} />
    <Route path="/huong-dan" element={<HuongDanPage />} />
    <Route path="/don" element={<DonPage />} />
    <Route path="*" element={<Navigate to={home} replace />} />
  </Route>
)
