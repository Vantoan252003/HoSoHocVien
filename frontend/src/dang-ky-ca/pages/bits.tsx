// Mẩu giao diện dùng chung các tab Đăng ký ca (pill, icKhoa, conHan, narrow của bản gốc).
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { demTxt, PILL_TT, type TT } from '../luat'

export const Pill = ({ t }: { t: TT }) => <span className={'pill ' + PILL_TT[t][0]}>{PILL_TT[t][1]}</span>

export const IcKhoa = ({ dong }: { dong: boolean }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
    <path className="k-quai" d={'M5 7V5a3 3 0 0 1 6 0' + (dong ? 'v2' : '')} style={dong ? undefined : { transform: 'translateY(-2px)' }} />
    <rect x="3" y="7" width="10" height="7" rx="1.6" fill="currentColor" stroke="none" />
  </svg>
)

/** "còn 2 ngày 03:04:05", chạy từng giây; hết hạn thì "đã quá hạn" */
export function DemNguoc({ han }: { han: number }) {
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t) }, [])
  const x = demTxt(han)
  return <span className="dem" data-dem>{x ? <>còn {x.d ? <><b>{x.d}</b> ngày </> : null}<b>{x.hms}</b></> : 'đã quá hạn'}</span>
}

/** Màn hẹp (≤600px): lưới chỉ hiện một ngày, chọn ngày ở thanh trên */
const mq = typeof matchMedia === 'function' ? matchMedia('(max-width:600px)') : null
export function useHep() {
  const [hep, datHep] = useState(!!mq?.matches)
  useEffect(() => {
    if (!mq) return
    const f = () => datHep(mq.matches)
    mq.addEventListener('change', f)
    return () => mq.removeEventListener('change', f)
  }, [])
  return hep
}

/** Dấu "?" cạnh tiêu đề có luật (BÍ THƯ chốt 20/12, lời thầy: "nó ko hiện ra, nhưng di chuyển vào dấu hỏi … sẽ ra phần mô tả").
 *  Màn có chuột: rê vào là hiện, rời ra là tắt. Màn chạm: chạm là hiện, chạm ra ngoài là tắt. Bình thường không thêm chữ nào.
 *  Chữ lấy từ máy chủ (luat_sua.mo_ta), không ghép số ở đây. Khung đặt cố định theo màn, không tràn mép trên điện thoại. */
const coChuot = typeof matchMedia === 'function' ? matchMedia('(hover:hover) and (pointer:fine)') : null
export function Hoi({ chu, nhan = 'Luật' }: { chu?: ReactNode; nhan?: string }) {
  const [mo, datMo] = useState(false)
  const [cho, datCho] = useState<{ left: number; top: number } | null>(null)
  const nut = useRef<HTMLButtonElement>(null), khung = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (!mo || !nut.current || !khung.current) return
    const b = nut.current.getBoundingClientRect(), k = khung.current.getBoundingClientRect(), W = innerWidth, H = innerHeight
    const left = Math.max(8, Math.min(b.left + b.width / 2 - k.width / 2, W - k.width - 8))
    const top = b.bottom + 6 + k.height <= H - 8 ? b.bottom + 6 : Math.max(8, b.top - 6 - k.height)
    datCho({ left, top })
  }, [mo])
  useEffect(() => {
    if (!mo) { datCho(null); return }
    const ngoai = (e: Event) => { if (!nut.current?.contains(e.target as Node) && !khung.current?.contains(e.target as Node)) datMo(false) }
    const tat = (e: Event) => { if (e.type !== 'keydown' || (e as KeyboardEvent).key === 'Escape') datMo(false) }
    document.addEventListener('pointerdown', ngoai)
    document.addEventListener('keydown', tat)
    addEventListener('scroll', tat, true)
    addEventListener('resize', tat)
    return () => { document.removeEventListener('pointerdown', ngoai); document.removeEventListener('keydown', tat); removeEventListener('scroll', tat, true); removeEventListener('resize', tat) }
  }, [mo])
  if (!chu) return null
  const chuot = !!coChuot?.matches
  return (
    <span className="hoi" onMouseEnter={chuot ? () => datMo(true) : undefined} onMouseLeave={chuot ? () => datMo(false) : undefined}>
      <button ref={nut} type="button" className="hoi-nut" aria-label={nhan} aria-expanded={mo} onClick={() => datMo((x) => chuot || !x)}>?</button>
      {mo && <span ref={khung} role="tooltip" className="hoi-khung" style={cho ? { left: cho.left, top: cho.top } : { visibility: 'hidden', left: 0, top: 0 }}>{chu}</span>}
    </span>
  )
}
