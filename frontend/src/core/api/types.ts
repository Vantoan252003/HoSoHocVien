// Kiểu dữ liệu dùng chung cho mọi công cụ (backend/app/core): người đăng nhập, nhân sự.

// 19/12 thầy: vd = Vận đơn, kt = Kế toán: mở sẵn, giao diện riêng đang làm (không vào Hồ sơ, Đăng ký ca)
export type Role = 'gv' | 'cskh' | 'sales' | 'ql' | 'vd' | 'kt'
export const VAI_RIENG: Partial<Record<Role, string>> = { vd: 'Vận đơn', kt: 'Kế toán' }
/** Vai ở Đăng ký ca */
export type CaRole = 'gv' | 'ql'
export type Tone = 'mute' | 'moi' | 'bl' | 'bad' | 'warn' | 'ok'

/** role: vai ở Hồ sơ học viên · shiftRole: vai ở Đăng ký ca (null = không dùng công cụ đó) */
export interface User { id: string; name: string; role: Role | null; shiftRole: CaRole | null }

/** Phiên dùng chung (/auth/phien): ai đang đăng nhập và hôm nay */
export interface Phien { user: User; today: string; realToday: string; allowDateTravel: boolean }

export interface Staff { id: string; name: string; role: Role | null; shiftRole: CaRole | null; active: boolean }
