import dayjs from 'dayjs'
import type { Tone } from '../../ho-so/types'

/** Thầy 15/12: ngày trên màn hình trong năm nay ghi dd/mm, khác năm ghi đủ dd/mm/yyyy. Ô gõ ngày vẫn dd/mm/yyyy. */
const gon = (iso: string) => { const d = dayjs(iso); return d.format(d.year() === dayjs().year() ? 'DD/MM' : 'DD/MM/YYYY') }
export const fmt = (iso: string | null | undefined) => (iso ? gon(iso) : '—')
export const fmtS = fmt
/** Câu gửi khách giữ y như cũ (thầy 15/12: câu gửi khách không đổi): luôn đủ năm / luôn dd/mm */
export const fmtDu = (iso: string | null | undefined) => (iso ? dayjs(iso).format('DD/MM/YYYY') : '—')
export const fmtNgan = (iso: string | null | undefined) => (iso ? dayjs(iso).format('DD/MM') : '—')
export const fmtDow = (iso: string) => {
  const d = dayjs(iso)
  return ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][d.day()] + ' ' + d.format('DD/MM')
}
export const isoOf = (d: Date | string | null | undefined) => (d ? dayjs(d).format('YYYY-MM-DD') : null)
export const daysBetween = (a: string, b: string) => dayjs(b).diff(dayjs(a), 'day')

export const TONE_COLOR: Record<Tone, string> = {
  mute: 'gray',
  moi: 'blue',
  bl: 'violet',
  bad: 'red',
  warn: 'orange',
  ok: 'teal',
}

export const LIGHT_COLOR: Record<string, string> = { xam: 'gray', xanh: 'green', cho: 'gray', vang: 'yellow', do: 'red' }

export const ROLE_LABEL: Record<string, string> = { gv: 'Giáo viên', cskh: 'CSKH', sales: 'Sales', ql: 'Quản lý' }

export const pancakeUrl = (conv: string) => `https://pancake.vn/hocvienlegato?c_id=${encodeURIComponent(conv)}`

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export async function copyText(t: string) {
  try {
    await navigator.clipboard.writeText(t)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = t
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    let ok = false
    try { ok = document.execCommand('copy') } catch { ok = false }
    ta.remove()
    return ok
  }
}

/** Ngày giờ: "15/12 14:05" (ngày trước, giờ sau; khác năm thì đủ năm) */
export const fmtTime = (ms: number | null | undefined) => (ms ? gon(dayjs(ms).format('YYYY-MM-DD')) + ' ' + dayjs(ms).format('HH:mm') : '—')

/** SĐT 10 số hiện dạng 0912 345 678 (hienSDT bản gốc) */
export const hienSDT = (x: string) => (x.length === 10 ? x.slice(0, 4) + ' ' + x.slice(4, 7) + ' ' + x.slice(7) : x)
