// Lịch chọn ngày của mọi nút 📅 trên web (15/12 thầy: bấm nút mà lịch không hiện). Tự vẽ, không nhờ lịch của trình duyệt:
// lúc nào cũng mở được, chữ Việt, tuần bắt đầu từ thứ Hai. Mỗi lúc chỉ có một lịch.
import './lich.css'
import { hienNgay, iso, soNgay, tuIso } from './ngay'

type Mo = { neo: HTMLElement; value: string; homNay: string; min?: string; max?: string; chon: (iso: string) => void }
const THU = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const RONG = 252, CAO = 300

let dang: (Mo & { el: HTMLElement; nam: number; thang: number }) | null = null

/** Các ô của một tháng, tuần từ thứ Hai; null = ô trống đầu tháng. */
export function oThang(nam: number, thang: number): (string | null)[] {
  const dau = soNgay(nam, thang, 1), soO = soNgay(nam, thang + 1, 1) - dau
  const trong = (new Date(dau * 864e5).getUTCDay() + 6) % 7
  return [...Array<null>(trong).fill(null), ...Array.from({ length: soO }, (_, i) => iso(dau + i))]
}

export function moLich(m: Mo) {
  const lai = dang?.neo === m.neo
  dongLich()
  if (lai) return // bấm lại đúng nút đó là đóng
  const [nam, thang] = (tuIso(m.value) == null ? m.homNay : m.value).split('-').map(Number)
  const el = document.createElement('div')
  el.className = 'lich-noi'
  el.setAttribute('role', 'dialog')
  el.setAttribute('aria-label', 'Chọn ngày')
  const r = m.neo.getBoundingClientRect()
  const duoi = r.bottom + 4
  el.style.top = `${duoi + CAO > innerHeight ? Math.max(4, r.top - CAO - 4) : duoi}px`
  el.style.left = `${Math.max(4, Math.min(r.left, innerWidth - RONG - 8))}px`
  dang = { ...m, el, nam, thang }
  el.onmousedown = (e) => e.preventDefault() // giữ con trỏ ở ô đang gõ
  el.onclick = bam
  ;(m.neo.closest('dialog') ?? document.body).append(el) // trong hộp thoại thì phải nằm trong hộp thoại mới bấm được
  ve()
  document.addEventListener('pointerdown', bamNgoai, true)
  document.addEventListener('keydown', phim, true)
  document.addEventListener('scroll', dongLich, true)
}

export function dongLich() {
  dang?.el.remove()
  dang = null
  document.removeEventListener('pointerdown', bamNgoai, true)
  document.removeEventListener('keydown', phim, true)
  document.removeEventListener('scroll', dongLich, true)
}

function ve() {
  if (!dang) return
  const { el, nam, thang, value, homNay, min, max } = dang
  el.innerHTML = `<div class="lich-dau"><button type="button" data-buoc="-1" aria-label="Tháng trước">‹</button><b>Tháng ${thang}/${nam}</b><button type="button" data-buoc="1" aria-label="Tháng sau">›</button></div><div class="lich-o">${THU.map((t) => `<i>${t}</i>`).join('')}${oThang(nam, thang)
    .map((d) => (d ? `<button type="button" data-ngay="${d}" aria-label="${hienNgay(d)}"${d === value ? ' aria-pressed="true"' : ''}${d === homNay ? ' class="nay"' : ''}${(min && d < min) || (max && d > max) ? ' disabled' : ''}>${+d.slice(8)}</button>` : '<span></span>'))
    .join('')}</div>`
}

function bam(e: MouseEvent) {
  const b = (e.target as HTMLElement).closest('button')
  if (!b || !dang) return
  e.stopPropagation()
  if (b.dataset.buoc) {
    const x = new Date(Date.UTC(dang.nam, dang.thang - 1 + Number(b.dataset.buoc), 1))
    dang.nam = x.getUTCFullYear()
    dang.thang = x.getUTCMonth() + 1
    ve()
    return
  }
  const { chon } = dang
  dongLich()
  chon(b.dataset.ngay as string)
}
const bamNgoai = (e: Event) => {
  const t = e.target as Node
  if (dang && !dang.el.contains(t) && !dang.neo.contains(t)) dongLich()
}
const phim = (e: KeyboardEvent) => {
  if (e.key !== 'Escape') return
  e.stopPropagation() // chỉ đóng lịch, không đóng cả hộp thoại
  e.preventDefault()
  dongLich()
}
