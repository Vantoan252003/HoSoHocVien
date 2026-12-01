// Kiểu dữ liệu dùng chung cho mọi công cụ (backend/app/core): người đăng nhập, nhân sự.

export type Role = 'gv' | 'cskh' | 'sales' | 'ql'
/** Vai ở Đăng ký ca */
export type CaRole = 'gv' | 'ql'
export type Tone = 'mute' | 'moi' | 'bl' | 'bad' | 'warn' | 'ok'

/** role: vai ở Hồ sơ học viên · shiftRole: vai ở Đăng ký ca (null = không dùng công cụ đó) */
export interface User { id: string; name: string; role: Role | null; shiftRole: CaRole | null }

/** Phiên dùng chung (/auth/phien): ai đang đăng nhập và hôm nay */
export interface Phien { user: User; today: string; realToday: string; allowDateTravel: boolean }

export interface Staff { id: string; name: string; role: Role | null; shiftRole: CaRole | null; active: boolean }
