// Tab của Hồ sơ học viên: tên, thứ tự theo vai và màu giữ đúng bản gốc (TABS0, MAU_TAB trong demo/ho-so-hoc-vien-thu.html).
import type { Role } from './types'

export type TabKey = 'viec' | 'duyet' | 'bl' | 'moi' | 'hv' | 'tq' | 'cong' | 'ns' | 'sp' | 'qt' | 'hd' | 'don'

export interface TabDef {
  key: TabKey
  path: string
  label: string
  /** Tên riêng theo vai (Quản lý thấy "Quy trình CSKH") */
  labelRole?: Partial<Record<Role, string>>
  /** Màu loại việc của bản gốc (data-mau): chấm màu trên tab, viền màu trên thẻ */
  mau?: 'bl' | 'moi' | 'cong'
}

export const TABS: Record<TabKey, TabDef> = {
  viec: { key: 'viec', path: '/viec', label: 'Việc hôm nay' },
  duyet: { key: 'duyet', path: '/duyet', label: 'Chờ duyệt', mau: 'bl' },
  bl: { key: 'bl', path: '/bao-luu', label: 'Bảo lưu', mau: 'bl' },
  moi: { key: 'moi', path: '/ho-so-moi', label: 'Hồ sơ mới / Gia hạn', mau: 'moi' },
  hv: { key: 'hv', path: '/hoc-vien', label: 'Học viên' },
  tq: { key: 'tq', path: '/tong-quan', label: 'Tổng quan' },
  cong: { key: 'cong', path: '/cong-ngay', label: 'Cộng ngày hàng loạt', mau: 'cong' },
  ns: { key: 'ns', path: '/nhan-su', label: 'Nhân sự & mã' },
  // 14/12 thầy: giá, sách, combo do quản lý sửa, tạm ở đây tới khi có giao diện giám đốc
  sp: { key: 'sp', path: '/san-pham', label: 'Sản phẩm & giá' },
  // 02/12 thầy: Quy trình (một ngày làm việc của CSKH) và Hướng dẫn cho giáo viên
  qt: { key: 'qt', path: '/quy-trinh', label: 'Quy trình', labelRole: { ql: 'Quy trình CSKH' } },
  hd: { key: 'hd', path: '/huong-dan', label: 'Hướng dẫn' },
  // 19/12 thầy (câu 28): địa chỉ + ghi chú đơn có loại, thay phần ghi chú của sheet Sales (mầm web Sales)
  don: { key: 'don', path: '/don', label: 'Đơn' },
}

export const tabLabel = (t: TabDef, role: Role) => t.labelRole?.[role] || t.label

export const ROLE_TABS: Record<Role, TabKey[]> = {
  cskh: ['viec', 'tq', 'bl', 'moi', 'hv', 'qt'], // 14/12 thầy: CSKH có Bảo lưu để dùng khi cần, không làm thường trực nên không hiện số
  gv: ['moi', 'bl', 'hv', 'hd'],
  sales: ['moi', 'don', 'hv'],
  ql: ['duyet', 'cong', 'moi', 'don', 'hv', 'tq', 'sp', 'ns', 'qt'],
  vd: [], // 19/12: Vận đơn, Kế toán chưa có tab nào ở Hồ sơ (App.tsx hiện trang "Giao diện riêng đang làm")
  kt: [],
}

/** Thứ tự nút đổi vai trên thanh trên (chỉ Quản lý thấy) */
export const ROLE_ORDER: Role[] = ['cskh', 'gv', 'ql', 'sales']
export const ROLE_SHORT: Record<Role, string> = { cskh: 'CSKH', gv: 'GV', ql: 'Quản lý', sales: 'Sales', vd: 'Vận đơn', kt: 'Kế toán' }

/** Tab mở đầu tiên: như bản gốc, vào thẳng tab đang có việc (tabMacDinh) */
export function homeTab(role: Role, counts: Record<string, number> | undefined): TabKey {
  if (role === 'gv') return counts?.bl ? 'bl' : 'moi'
  if (role === 'ql') return counts?.duyet ? 'duyet' : 'tq'
  return ROLE_TABS[role][0]
}

export function tabOfPath(pathname: string): TabKey | undefined {
  return (Object.values(TABS).find((t) => pathname === t.path || pathname.startsWith(t.path + '/')) || undefined)?.key
}
