// Cách ghi số của khung Giám đốc: số lớn ghi gọn, chữ đầy đủ để ở title (rê vào thấy từng đồng).
import type { Mang } from './types'

const vn = (n: number, le = 0) => n.toLocaleString('vi-VN', { maximumFractionDigits: le })

export const so = (n: number) => vn(n)
export const tienDu = (n: number) => vn(n) + 'đ' // thầy 15/12: 1.700.000đ
/** 1,41 tỷ · 316 triệu · 2,5 triệu · 490 nghìn */
export function tien(n: number): string {
  const a = Math.abs(n)
  if (a >= 999_500_000) return vn(n / 1e9, 2) + ' tỷ'
  if (a >= 999_500) return vn(n / 1e6, a < 9_950_000 ? 1 : 0) + ' triệu'
  return a ? vn(n / 1000) + ' nghìn' : '0'
}
export const phanTram = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0)

/** "01–13/12/2025", "01/01–13/12/2025" (dd/mm, Uỷ ban 15/12); "Tháng 11/2026" khi trọn tháng thì để nơi gọi tự ghi */
export function khoang(tu: string, den: string): string {
  const [y, m, d] = tu.split('-').map(Number)
  const [y2, m2, d2] = den.split('-').map(Number)
  const p = (n: number) => String(n).padStart(2, '0')
  const nam = y === y2 && y === new Date().getFullYear() ? '' : `/${y}` // thầy 15/12: năm nay không ghi năm
  if (y === y2 && m === m2) return `${p(d)}–${p(d2)}/${p(m)}${nam}`
  return y === y2 ? `${p(d)}/${p(m)}–${p(d2)}/${p(m2)}${nam}` : `${p(d)}/${p(m)}/${y}–${p(d2)}/${p(m2)}/${y2}`
}

export const MANG: { k: Mang; ten: string; mau: string }[] = [
  { k: 'O', ten: 'Online', mau: 'var(--gd-1)' },
  { k: 'V', ten: 'Video call', mau: 'var(--gd-2)' },
  { k: 'S', ten: 'Sách', mau: 'var(--gd-3)' },
]
/** Năm nay / cái đang nói tới là màu chính, cái để so là xám */
export const MAU_NAY = 'var(--gd-1)'
export const MAU_SO = 'var(--gd-xam)'

/** Vạch chia trục: 3–5 mốc tròn số, mốc cuối không nhỏ hơn max */
export function vach(max: number): number[] {
  if (max <= 0) return [0, 1]
  const tho = max / 4
  const bac = 10 ** Math.floor(Math.log10(tho))
  const buoc = Math.max(1, [1, 2, 2.5, 5, 10].map((x) => x * bac).find((x) => x >= tho) || 10 * bac)
  const out = [0]
  while (out[out.length - 1] < max) out.push(out.length * buoc)
  return out
}
