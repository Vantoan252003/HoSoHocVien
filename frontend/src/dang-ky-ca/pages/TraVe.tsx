// Q12 (19/12): bài trả về khi GV hết ca, đổi giờ, nghỉ sớm, và ai nhận lại. Thầy: "bot sẽ khai tử"; nay Checklist ca GV trong Trợ lý báo về.
// Web chỉ hiện để Quản lý và GV thấy, không có nút giao. Dữ liệu: /api/tro-ly/tra-ve → t.traVe.
import type { TraVe as Dong } from '../api'

const gio = (s: string) => `${s.slice(8, 10)}/${s.slice(5, 7)} ${s.slice(11, 16)}`

export function TraVe({ ds, gv }: { ds?: Dong[]; gv?: boolean }) {
  if (!ds?.length) return null
  return (
    <details className="tra-ve" style={{ marginTop: 12 }}>
      <summary><b>Bài đã trả về</b> <span className="muted">{ds.length} bài tuần này</span></summary>
      <ul className="log">{ds.map((x) => (
        <li key={x.id}><span className="tm">{gio(x.tra)}</span>
          <span>{!gv && <><b>{x.n}</b> · </>}{x.hv || 'Không rõ tên'}{x.lyDo && <span className="muted"> ({x.lyDo})</span>}
            {' · '}{x.giaoLai ? <>giao lại {x.giaoLai}{x.giaoLaiLuc && <span className="muted"> {gio(x.giaoLaiLuc)}</span>}</> : <span className="muted">chưa giao lại</span>}</span>
        </li>
      ))}</ul>
    </details>
  )
}
