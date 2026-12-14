// Khung "Đang bảo lưu mà đã gửi bài" ở tab Bảo lưu (gbBox, veGB, gbHang bản gốc 12/12). Máy chủ đã chọn sẵn ai và nên hỏi gì (/suggestions, dangGui);
// nút ở đây chỉ mở form điền sẵn ở trang học viên, người bấm lưu.
import { useNavigate } from 'react-router-dom'
import { useMeta, useSuggestions } from '../api'
import type { GuiBaiKhiBL } from '../types'
import { bao, GoiY } from '../../core/components/GocUi'
import { Pill } from '../../core/components/Pill'
import { fmtS } from '../../core/lib/format'
import { moPancakeChepTen, NutPK } from '../pancake'
import { datGiu, useGiu } from './giuKy'

function Hang({ r, giu }: { r: GuiBaiKhiBL; giu?: boolean }) {
  const nav = useNavigate()
  const homNay = useMeta()?.today || ''
  const h = r.enrollment
  const moForm = () => nav(`/hoc-vien/${h.studentId}?` + (r.cancel ? `xoa-dot=${r.resId}&gui-bai=1` : `sua-dot=${r.resId}&gui-bai=1&den=${homNay}`))
  return (
    <div className="row dx-r">
      <div>
        <button className="ten" onClick={() => nav(`/hoc-vien/${h.studentId}`)}>{h.fb}</button><NutPK e={h} />
        <div className="meta">{h.code} · {h.goi} · <Pill tone={h.tone}>{h.status}</Pill></div>
      </div>
      <div className="viec">
        <div className="dx-dau"><span className={`pill ${r.cancel ? 'p-warn' : 'p-bl'}`}>{r.cancel ? 'Hỏi huỷ kỳ' : 'Đề nghị kết thúc hôm nay'}</span><span className="meta">gửi bài {fmtS(r.sent)}</span></div>
        <div className="dx-cau">Bảo lưu {fmtS(r.s)}–{fmtS(r.e)} ({r.days} ngày), gửi bài sau {r.after} ngày. {r.cancel ? 'Hỏi học viên có muốn huỷ kỳ bảo lưu để học tiếp không.' : 'Đề nghị học viên kết thúc bảo lưu hôm nay để học tiếp.'}</div>
      </div>
      <div className="nut2">
        {giu ? <button className="lk" onClick={() => datGiu(r.key, false)}>Hiện lại</button> : (
          <>
            <button className="btn" disabled={!homNay} onClick={moForm}>{r.cancel ? 'Huỷ kỳ' : 'Kết thúc hôm nay'}</button>
            {h.pancake && <button className="btn phu" onClick={() => moPancakeChepTen(h)}>Mở Pancake</button>}
            <button className="lk" title="Học viên muốn giữ kỳ bảo lưu" onClick={() => { datGiu(r.key, true); bao('Đã ghi học viên giữ kỳ. Xem lại ở mục "Học viên giữ kỳ".') }}>Giữ kỳ</button>
          </>
        )}
      </div>
    </div>
  )
}

export function DangGuiBai() {
  const DX = useSuggestions().data
  const giu = useGiu()
  const ds = DX?.dangGui || []
  if (!DX || !ds.length) return null
  const mo = ds.filter((r) => !giu.has(r.key)), da = ds.filter((r) => giu.has(r.key)), n = DX.resMin
  return (
    <section className="card dx" id="gbBox" style={{ marginTop: 14 }}>
      <div className="dx-h">
        <div><h3 style={{ margin: 0 }}>Đang bảo lưu mà đã gửi bài<GoiY t={`Kỳ bảo lưu tối thiểu ${n} ngày. Gửi bài khi chưa đủ ${n} ngày: hỏi huỷ kỳ. Đủ ${n} ngày trở lên: đề nghị kết thúc hôm nay. Học viên đồng ý thì sửa hồ sơ, máy gỡ tag Bảo lưu sau lượt đồng bộ sáng hôm sau. Không đồng ý thì bấm Giữ kỳ, tới ngày CSKH nhắc như thường.`} /></h3></div>
        {mo.length > 0 && <span className="pill p-warn">{mo.length} cần hỏi</span>}
      </div>
      {mo.length > 0 && <div className="list" style={{ marginTop: 10 }}>{mo.map((r) => <Hang key={r.resId} r={r} />)}</div>}
      {da.length > 0 && (
        <details className="dx-gap"><summary>Học viên giữ kỳ <span className="n">{da.length}</span></summary>
          <div className="list">{da.map((r) => <Hang key={r.resId} r={r} giu />)}</div></details>
      )}
    </section>
  )
}
