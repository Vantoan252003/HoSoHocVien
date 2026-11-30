// Mảnh nhỏ dùng chung, y chang bản gốc: chữ "i" gợi ý (goiY), nút mở Pancake (nutPK), báo nhanh (toast).
import { notifications } from '@mantine/notifications'
import type { EnrollmentSummary } from '../api/types'
import { copyText, pancakeUrl } from '../lib/format'

export const bao = (message: string) => notifications.show({ message })

export const PK_ICON = (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 4h6v6" /><path d="M20 4l-9 9" /><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </svg>
)

/** Chữ "i" tròn, rê chuột / chạm thì hiện lời giải thích */
export function GoiY({ t }: { t: string }) {
  return <span className="i" tabIndex={0} role="note" aria-label={t} data-tip={t}>i</span>
}

/** Mở trang Pancake, chép tên để dán vào ô tìm (khi chưa có hội thoại page lớn) */
export function moPancakeChepTen(e: EnrollmentSummary, gmail = '') {
  const ten = e.pancake?.name || gmail || e.fb
  window.open('https://pancake.vn/hocvienlegato', 'pancake-cskh', 'noopener')
  copyText(ten).then((ok) => bao(ok ? `Đã chép tên "${ten}". Dán vào ô tìm trên Pancake; nhiều kết quả thì chọn hội thoại có ghi chú ${e.baseCode}.` : 'Không chép được tên.'))
}

/** Nút nhỏ cạnh tên: mở thẳng hội thoại Pancake (nutPK bản gốc). Chưa nối được hội thoại thì không hiện. */
export function NutPK({ e }: { e: EnrollmentSummary }) {
  const p = e.pancake
  if (!p?.conv) return null
  if (p.page === 'LON') {
    return <a className="pk-mo" href={pancakeUrl(p.conv)} target="pancake-cskh" rel="noopener" title="Mở hội thoại trên Pancake">{PK_ICON}</a>
  }
  return <button className="pk-mo" onClick={() => moPancakeChepTen(e)} title="Mở Pancake, chép tên để tìm">{PK_ICON}</button>
}
