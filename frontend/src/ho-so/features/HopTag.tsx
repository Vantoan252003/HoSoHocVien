// Ô "Máy tập gắn, tháo tag Bảo lưu" (chế độ CHỈ BÁO, KHÔNG LÀM), theo bản gốc 02/12/2026 (hopTag).
// Máy chủ Trợ lý ghi việc nó ĐỊNH làm vào tag-bao-luu.json, không đổi tag nào trên Pancake. CSKH vẫn tháo tay, GV vẫn gắn tay.
// Ô này để thầy / quản lý so ý định của máy với thực tế trước khi cho bật thật. Hiện ở ngăn Hết bảo lưu (CSKH) và tab Bảo lưu (GV).
// Dữ liệu dựng ở máy chủ (backend/app/ho_so/tag_bao_luu.py); không có file hoặc không ở chế độ chỉ báo thì không hiện gì.
import { useNavigate } from 'react-router-dom'
import { useHopTag } from '../api'
import type { EnrollmentSummary } from '../types'
import { NutPK } from '../pancake'

function Ten({ e }: { e: EnrollmentSummary }) {
  const nav = useNavigate()
  return <div><button className="ten" onClick={() => nav(`/hoc-vien/${e.studentId}`)}>{e.fb}</button><NutPK e={e} /><div className="meta">{e.code}</div></div>
}

export function HopTagBaoLuu() {
  const o = useHopTag().data
  if (!o) return null
  const lech = o.tay.length + o.ganTay.length
  const le = (r: { luc: string; enrollment: EnrollmentSummary }, viec: string, nhan: string, k: string) => (
    <div className="row" key={k}><Ten e={r.enrollment} /><div className="viec">{viec}<div className="meta">thấy lúc {r.luc}</div></div><div><span className="pill p-warn">{nhan}</span></div></div>
  )
  return (
    <details className="tk-hop" open>
      <summary>Máy tập gắn, tháo tag Bảo lưu <span className="pill p-mute">chỉ báo, không làm</span> · định gắn <b>{o.gan}</b> (khớp {o.ganKhop}) · định tháo <b>{o.thao}</b> (khớp {o.thaoKhop}){lech ? <> · người làm mà máy không định <b>{lech}</b></> : null}</summary>
      <p className="meta" style={{ margin: '6px 14px 8px' }}>Máy chưa đổi tag nào trên Pancake. Giáo viên vẫn gắn, CSKH vẫn tháo tag tay như cũ. Cột giữa là việc máy sẽ làm nếu được bật, cột phải là thực tế trên Pancake. Máy đọc Pancake lần cuối {o.read}{o.mang != null ? `, ${o.mang} hội thoại đang mang tag Bảo lưu` : ''}.</p>
      <div className="list">
        {o.rows.length ? o.rows.map((r) => (
          <div className="row" key={r.id}><Ten e={r.enrollment} /><div className="viec">{r.ly}<div className="meta">máy ghi {r.luc}</div></div><div><span className={`pill ${r.tone}`}>{r.real}</span></div></div>
        )) : <div className="trong-list">Máy chưa có ý định nào: hồ sơ và tag đang khớp nhau.</div>}
        {o.tay.map((r, i) => le(r, 'Máy không định tháo: hồ sơ còn đợt bảo lưu đang chạy', 'Người đã tháo tag', 'tay' + i))}
        {o.ganTay.map((r, i) => le(r, 'Máy không định gắn: hồ sơ không có đợt bảo lưu nào đang chạy', 'Người đã gắn tag', 'gan' + i))}
      </div>
    </details>
  )
}
