// Tab của Hồ sơ học viên: tên, thứ tự theo vai và màu giữ đúng bản gốc (TABS0, MAU_TAB trong demo/ho-so-hoc-vien-thu.html).
import type { Role } from '../api/types'

export type TabKey = 'viec' | 'duyet' | 'bl' | 'moi' | 'hv' | 'tq' | 'cong' | 'ns'

export interface TabDef {
  key: TabKey
  path: string
  label: string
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
}

export const ROLE_TABS: Record<Role, TabKey[]> = {
  cskh: ['viec', 'tq', 'moi', 'hv'],
  gv: ['moi', 'bl', 'hv'],
  sales: ['moi', 'hv'],
  ql: ['duyet', 'cong', 'moi', 'hv', 'tq', 'ns'],
}

/** Thứ tự nút đổi vai trên thanh trên (chỉ Quản lý thấy) */
export const ROLE_ORDER: Role[] = ['cskh', 'gv', 'ql', 'sales']
export const ROLE_SHORT: Record<Role, string> = { cskh: 'CSKH', gv: 'GV', ql: 'Quản lý', sales: 'Sales' }

/** Tab mở đầu tiên: như bản gốc, vào thẳng tab đang có việc (tabMacDinh) */
export function homeTab(role: Role, counts: Record<string, number> | undefined): TabKey {
  if (role === 'gv') return counts?.bl ? 'bl' : 'moi'
  if (role === 'ql') return counts?.duyet ? 'duyet' : 'tq'
  return ROLE_TABS[role][0]
}

export function tabOfPath(pathname: string): TabKey | undefined {
  return (Object.values(TABS).find((t) => pathname === t.path || pathname.startsWith(t.path + '/')) || undefined)?.key
}
