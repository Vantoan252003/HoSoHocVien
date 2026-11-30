// Đọc / hiện ngày giống bản gốc (docNgay, thuCua, hienNgay). Ngày đi lại dạng ISO "YYYY-MM-DD"; tính bằng số ngày UTC cho khỏi lệch múi giờ.
const DAY = 864e5
const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
const f2 = (x: number) => String(x).padStart(2, '0')

export const soNgay = (y: number, m: number, d: number) => Math.round(Date.UTC(y, m - 1, d) / DAY)
const ngayCua = (n: number) => new Date(n * DAY)
export const tuIso = (s: string | null | undefined): number | null => {
  if (!s) return null
  const [y, m, d] = s.split('-').map(Number)
  return soNgay(y, m, d)
}
export const iso = (n: number) => {
  const x = ngayCua(n)
  return `${x.getUTCFullYear()}-${f2(x.getUTCMonth() + 1)}-${f2(x.getUTCDate())}`
}
export const congNgay = (s: string, n: number) => iso((tuIso(s) as number) + n)

/** "2026-11-28" → "28/11/2026" */
export const hienNgay = (v: string | null | undefined) => {
  const n = tuIso(v)
  if (n == null) return ''
  const x = ngayCua(n)
  return `${f2(x.getUTCDate())}/${f2(x.getUTCMonth() + 1)}/${x.getUTCFullYear()}`
}

/**
 * Đọc chữ người gõ thành ngày ISO. `xong` = đã rời ô, nhận thêm kiểu 2811, 28/11/26.
 * Trả '' khi ô trống, null khi sai, undefined khi có thể đang gõ dở (vd "28/1" chưa xong "28/11").
 * Không ghi năm thì lấy năm gần hôm nay nhất.
 */
export function docNgay(txt: string, xong: boolean, homNay: string): string | null | undefined {
  const t = String(txt || '').trim()
  if (!t) return ''
  let m: (string | undefined)[] | null = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}))?$/.exec(t)
  if (m && !xong && (m[2] as string).length < 2 && !m[3]) return undefined
  if (!m && xong) {
    m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2})$/.exec(t)
      || (/^\d{4}$|^\d{6}$|^\d{8}$/.test(t) ? [t, t.slice(0, 2), t.slice(2, 4), t.slice(4) || undefined] : null)
  }
  if (!m) return xong ? null : undefined
  const d = +(m[1] as string), th = +(m[2] as string)
  let y = m[3] ? +m[3] : null
  if (y != null && y < 100) y += 2000
  const T = tuIso(homNay) as number
  const thu = (yy: number) => {
    const n = soNgay(yy, th, d)
    const x = ngayCua(n)
    return x.getUTCDate() === d && x.getUTCMonth() + 1 === th ? n : null
  }
  let n: number | null
  if (y == null) {
    const y0 = ngayCua(T).getUTCFullYear()
    n = [y0 - 1, y0, y0 + 1].map(thu).filter((v): v is number => v != null).sort((a, b) => Math.abs(a - T) - Math.abs(b - T))[0] ?? null
  } else n = y >= 2015 && y <= 2100 ? thu(y) : null
  return n == null ? null : iso(n)
}

/** "Thứ Ba · ngày mai", "Thứ Hai · 5 ngày nữa" */
export function thuCua(v: string, homNay: string) {
  const n = tuIso(v)
  if (n == null) return ''
  const k = n - (tuIso(homNay) as number)
  return THU[ngayCua(n).getUTCDay()] + (k === 0 ? ' · hôm nay' : k === 1 ? ' · ngày mai' : k === -1 ? ' · hôm qua' : k > 0 ? ` · ${k} ngày nữa` : ` · ${-k} ngày trước`)
}

/** Thứ Hai tuần tới (nếu hôm nay là Thứ Hai thì lấy Thứ Hai tuần sau) */
export function thuHaiToi(homNay: string) {
  const T = tuIso(homNay) as number
  return iso(T + (((1 - ngayCua(T).getUTCDay() + 7) % 7) || 7))
}
