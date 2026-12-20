// Luật Đăng ký ca, chép từ demo/dang-ky-ca-mo-phong.html (bản gốc). Máy chủ dùng cùng bộ số (backend/app/dang_ky_ca/luat.py).
// BÍ THƯ 20/12: số người cần mỗi ca, lượt đổi giờ, hạn gửi do Quản lý sửa, nên KHÔNG chép ở đây: đọc t.luat / useLuat() từ máy chủ.
// Một ô = ngày*100 + thứ tự khung giờ (key(d,si) bản gốc).

export interface Ca { ten: string; gio: string; slots: number[]; chieu?: boolean }
export const CA: Ca[] = [
  { ten: 'Sáng', gio: '8–12h', slots: [8, 9, 10, 11] },
  { ten: 'Trưa', gio: '12–16h', slots: [12, 13, 14, 15] },
  { ten: 'Chiều', gio: '16–20h', slots: [16, 17, 18, 19], chieu: true },
  { ten: 'Tối', gio: '20–24h', slots: [20, 21, 22, 23] },
  { ten: 'Khuya', gio: '0–3h rạng sáng', slots: [0, 1, 2] },
]
export const SLOTS: { h: number; ci: number }[] = []
CA.forEach((c, ci) => c.slots.forEach((h) => SLOTS.push({ h, ci })))
export const THU = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

export const lbl = (h: number) => `${String(h).padStart(2, '0')}–${String((h + 1) % 24).padStart(2, '0')}`
export const key = (d: number, s: number) => d * 100 + s
export const ngayCua = (k: number) => Math.floor(k / 100)
export const slotCua = (k: number) => k % 100

/** giờ bắt đầu theo thứ tự trong ngày → "16–22h, 0–2h" (cùng kiểu tên ca; luat.py khoang_gio) */
export function khoangGio(hs: number[]) {
  const out: [number, number][] = []
  let a: number | null = null, b = 0
  hs.forEach((h) => { if (a === null) { a = b = h } else if (h === (b + 1) % 24) { b = h } else { out.push([a, b]); a = b = h } })
  if (a !== null) out.push([a, b])
  return out.map(([x, y]) => `${x % 24}–${(y + 1) % 24 || 24}h`).join(', ')
}

export interface HeSo { f: number; vuot: boolean; rieng: boolean }
/** Hệ số dự kiến: đi theo thứ tự thời gian trong tuần; Ca Chiều x1.5 từ giờ đầu; phần giờ sau mốc 30h cộng 0.5 (không hồi tố).
 *  Giờ đổi / tăng ca quản lý đã duyệt kèm hệ số riêng thì tính đúng hệ số đó. */
export function heSo(sel: Set<number>, rieng?: Record<string, number>) {
  const order: [number, number][] = []
  for (let d = 0; d < 7; d++) SLOTS.forEach((_, si) => { if (sel.has(key(d, si))) order.push([d, si]) })
  const m = new Map<number, HeSo>()
  let cum = 0
  for (const [d, si] of order) {
    const k = key(d, si), base = CA[SLOTS[si].ci].chieu ? 1.5 : 1
    const f = cum >= 30 ? base + 0.5 : base
    const r = rieng?.[String(k)]
    m.set(k, { f: r ?? f, vuot: cum >= 30, rieng: r != null })
    cum++
  }
  return m
}

export const HS_CHON: [string, string][] = [['tu', 'Tự tính'], ['1', 'x1.0'], ['1.5', 'x1.5'], ['2', 'x2.0']]
/** Lúc bắt đầu thật của ô k (Ca Khuya 0–3h thuộc ngày vận hành hôm trước, nên rơi vào ngày lịch sau). Khớp gio_bat_dau ở máy chủ. */
export function gioBatDau(tuan: string, k: number) {
  const [y, m, d] = tuan.split('-').map(Number), h = SLOTS[slotCua(k)].h
  return new Date(y, m - 1, d + ngayCua(k) + (h < 3 ? 1 : 0), h).getTime()
}
/** 19/12 thầy: GV không xin đổi giờ đã qua. Ô đã bắt đầu, kể cả ô đang chạy dở (thầy chốt Q8). Khớp da_qua ở máy chủ. */
export const daQua = (tuan: string, k: number, luc = Date.now()) => gioBatDau(tuan, k) <= luc
/** Ô đang chạy dở: chỉ ô này mới Xin nghỉ sớm được (đề xuất BÍ THƯ cho Q8). */
export const dangChay = (tuan: string, k: number, luc = Date.now()) => gioBatDau(tuan, k) <= luc && luc < gioBatDau(tuan, k) + 3_600_000
/** Q9, BÍ THƯ chốt chữ. Khớp HET_LUOT ở máy chủ. */
export const HET_LUOT = 'Đã hết lượt đổi giờ của tuần này. Cần đổi thêm thì nhắn Quản lý duyệt thủ công.'
/** BÍ THƯ 20/12: Quản lý đặt tổng = 0 lần/tuần */
export const KHONG_LUOT = 'Hiện không xin đổi giờ trên web được. Cần đổi thì nhắn Quản lý duyệt thủ công.'
export const hsTxt = (v: string) => (v === 'tu' ? 'hệ số tự tính' : 'x' + (+v).toFixed(1))

export function khac(a: Set<number>, b: Set<number>) {
  return { them: [...b].filter((k) => !a.has(k)).sort((x, y) => x - y), bo: [...a].filter((k) => !b.has(k)).sort((x, y) => x - y) }
}
export const gioCa = (sel: Set<number>, d: number, ci: number) => SLOTS.reduce((n, s, si) => n + (s.ci === ci && sel.has(key(d, si)) ? 1 : 0), 0)

export const TAC: [string, string][] = [['sb', 'Sửa bài'], ['check', 'Check trình độ'], ['ts', 'Tâm sự'], ['gd', 'Giải đáp / Xử lý vấn đề'], ['bl', 'Xử lý bảo lưu'], ['gtl', 'Gửi tài liệu'], ['vp', 'Việc phụ']]

export type TT = 'nhap' | 'gui' | 'chot' | 'chua'
export const PILL_TT: Record<TT, [string, string]> = { nhap: ['nhap', 'Nháp, chưa gửi'], gui: ['gui', 'Đã gửi'], chot: ['chot', 'Đã chốt'], chua: ['chua', 'Chưa mở lịch'] }

/** Hạn gửi đếm ngược từng giây (demTxt bản gốc) */
export function demTxt(han: number) {
  const ms = han - Date.now()
  if (ms <= 0) return null
  const s = Math.floor(ms / 1e3), d = Math.floor(s / 86400), p = (n: number) => String(n).padStart(2, '0')
  return { d, hms: `${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` }
}
