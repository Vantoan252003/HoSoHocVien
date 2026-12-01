// Mẩu giao diện dùng chung các tab Đăng ký ca (pill, icKhoa, conHan, narrow của bản gốc).
import { useEffect, useState } from 'react'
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
