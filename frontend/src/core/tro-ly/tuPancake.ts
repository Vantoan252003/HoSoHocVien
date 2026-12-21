// Dữ liệu tiện ích chuyển từ Pancake sang (apTuPK bản gốc): Sales bấm trên khung Trợ lý → web điền sẵn form.
// Giữ ở đây tới khi trang Hồ sơ mới / Bảo lưu lấy ra dùng; chưa đăng nhập thì chờ, đăng nhập xong mới điền.
import { gui } from './kenh'
import type { TuPancake } from './tin'

export type DuLieuPK = TuPancake & {
  viec?: 'tl' | 'bl'
  ten?: string
  ma?: string[]
  gmail?: string[]
  sdt?: string[]
  goi?: string
  khoa?: string
  luc?: number
  troLy?: string
  lyDo?: { t: string; cau: string }
  /** mon (15/12): id món trong bảng Sản phẩm & giá (GET /api/san-pham/dang-ban, mục mon); có mon thì gói lấy theo món */
  sales?: { gmail?: string; goi?: string; mon?: number; sd?: string; tuLuu?: boolean }
}

let cho: DuLieuPK | null = null
let xem: string | null = null
const nguoi = new Set<() => void>()
const bao = () => nguoi.forEach((f) => f())

export const tuPK = {
  /** Lấy dữ liệu đang chờ (không xoá) */
  xemCho: () => cho,
  /** Lấy và xoá: trang nào dùng thì gọi */
  lay: () => { const d = cho; cho = null; return d },
  dat: (d: DuLieuPK) => { cho = d; bao() },
  /** Mã hồ sơ tiện ích muốn mở (nút nhỏ trên thẻ học viên ở Pancake) */
  layXem: () => { const m = xem; xem = null; return m },
  datXem: (ma: string) => { xem = ma; bao() },
  nghe: (f: () => void) => { nguoi.add(f); return () => { nguoi.delete(f) } },
}

/** Báo về khung Trợ lý: lần tự lưu có thành không (ho-so-tu-luu) */
export function baoTuLuu(d: DuLieuPK | null, ok: boolean, ly: string) {
  if (d?.conv) gui('ho-so-tu-luu', { conv: d.conv, ok, ly })
}
