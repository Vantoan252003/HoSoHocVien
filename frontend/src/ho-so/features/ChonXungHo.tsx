// Ô chọn xưng hô của một học viên (13/12 thầy chốt): 10 mục + "khác" gõ tay. Lưu theo NGƯỜI vào hồ sơ;
// trang Việc, trang Bảo lưu, khung Sales và Trợ lý trên Pancake cùng dùng một chữ này. Luôn hiện đúng chữ đang lưu.
import { useState } from 'react'
import { useWrite } from '../api'
import { XUNG } from '../messages'

export function ChonXungHo({ studentId, value, onDoi }: { studentId: number; value: string | null; onDoi: (x: string) => void }) {
  const luu = useWrite<string, { ok: boolean; value: string }>((x) => ({ path: `/students/${studentId}/salutation`, body: { value: x } }))
  const rieng = !!value && !(XUNG as readonly string[]).includes(value)
  const [go, datGo] = useState<string | null>(null) // đang gõ tay; null = không gõ
  const [chonLai, datChonLai] = useState(false) // đang lưu tên riêng nhưng người dùng muốn mở lại danh sách
  // Chỉ đổi chữ trên màn khi hồ sơ đã lưu xong; máy chủ có thể chuẩn lại chữ ("Chị" ⇒ "chị")
  const ghi = (x: string) => luu.mutate(x, { onSuccess: (r) => { onDoi(r.value); datGo(null); datChonLai(false) } })
  const xong = () => {
    const x = (go ?? '').replace(/\s+/g, ' ').trim()
    if (luu.isPending) return
    if (!x || x === value) datGo(null)
    else ghi(x)
  }

  if (go !== null || (rieng && !chonLai)) {
    return (
      <span className="xh-o">
        <input aria-label="Xưng hô tự gõ" value={go ?? value ?? ''} maxLength={20} placeholder="gõ cách gọi" autoFocus={go !== null} disabled={luu.isPending}
          onChange={(e) => datGo(e.currentTarget.value)} onBlur={xong}
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') datGo(null) }} />
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { datGo(null); datChonLai(true) }}>danh sách</button>
      </span>
    )
  }
  return (
    <span className="xh-o">
      <select aria-label="Xưng hô" value={rieng ? 'rieng' : value ?? ''} disabled={luu.isPending}
        onChange={(e) => { const x = e.currentTarget.value; if (x === 'khác') datGo(''); else if (x === 'rieng') datChonLai(false); else if (x) ghi(x) }}>
        {!value && <option value="">chưa chọn</option>}
        {rieng && <option value="rieng">{value}</option>}
        {XUNG.map((x) => <option key={x} value={x}>{x}</option>)}
        <option value="khác">khác…</option>
      </select>
    </span>
  )
}
