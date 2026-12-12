// Kiểu cho bộ máy chép từ bản gốc (may.js là JavaScript thuần, giữ nguyên mã bản gốc).
export interface MayNoi {
  goi: (path: string, body: unknown) => Promise<unknown | null>
  lamMoi: () => void
  diTab: (tab: string) => void
  doi: () => void
  toast: (t: string) => void
}
export function batMay(h: MayNoi, me: { ten: string; vai: 'gv' | 'ql' }): () => void
export function moTab(el: HTMLElement | null, tab: string): void
export function napDuLieu(d: unknown): void
export function napTuan(q: unknown, xem: boolean): void
export function napAva(ds: Record<string, unknown> | undefined): void
export function nhanKhoang(): string
export function soViecCB(): number
export function nhacCB(): string
export function tinMock(): string
export function laKhoangKq(tab: string): boolean
export function moTuQuyTrinh(tab: string): void
