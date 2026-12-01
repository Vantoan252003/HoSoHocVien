// Nút mở Pancake của Hồ sơ học viên (nutPK bản gốc).
import { bao, PK_ICON } from '../core/components/GocUi'
import { copyText, pancakeUrl } from '../core/lib/format'
import type { EnrollmentSummary } from './types'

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
