// Ô tag Bảo lưu ở ngăn Hết bảo lưu (CSKH) và tab Bảo lưu. Dữ liệu: backend/app/ho_so/tag_bao_luu.py (từ tag-bao-luu.json của máy chủ Trợ lý).
// · Chỉ báo (bản gốc 02/12): máy không đổi tag nào, người vẫn gắn, gỡ tay; ô để so ý định của máy với thực tế trước khi bật thật. Từ 15/12 chỉ Quản lý thấy.
// · Làm thật (14/12 thầy cho máy tự gắn, tự gỡ): chỉ hiện cảnh báo đỏ và ca cần người xem. Không có gì cần người thì ẩn.
import { useNavigate } from 'react-router-dom'
import { useSession } from '../../core/session'
import { useHopTag } from '../api'
import type { EnrollmentSummary, HopTagThat } from '../types'
import { NutPK } from '../pancake'

function Ten({ e }: { e: EnrollmentSummary }) {
  const nav = useNavigate()
  return <div><button className="ten" onClick={() => nav(`/hoc-vien/${e.studentId}`)}>{e.fb}</button><NutPK e={e} /><div className="meta">{e.code}</div></div>
}

const LAM_TAY = { gan: 'Máy chưa gắn tag Bảo lưu. Vẫn gắn tay trên Pancake.', go: 'Máy chưa gỡ tag Bảo lưu. Vẫn gỡ tay trên Pancake.' }

function HopThat({ o }: { o: HopTagThat }) {
  if (!o.off.length && !o.warnings.length && !o.review.length) return null
  return (
    <details className="tk-hop" open>
      <summary>Tag Bảo lưu cần xem{o.review.length ? <> <b>{o.review.length}</b></> : null}</summary>
      {o.warnings.map((c, i) => <div className="err" role="alert" style={{ margin: '8px 14px' }} key={i}>{c}</div>)}
      {o.off.map((c) => <p className="meta" style={{ margin: '6px 14px 8px' }} key={c}>{LAM_TAY[c]}</p>)}
      {o.review.length > 0 && <div className="list">
        {o.review.map((r, i) => (
          <div className="row" key={r.ma + i}>{r.enrollment ? <Ten e={r.enrollment} /> : <div>{r.ma || 'Chưa có mã khoá'}</div>}<div className="viec">{r.ly}<div className="meta">thấy lúc {r.luc}</div></div><div><span className="pill p-warn">Cần xem</span></div></div>
        ))}
      </div>}
    </details>
  )
}

export function HopTagBaoLuu() {
  const o = useHopTag().data
  const { role } = useSession()
  if (!o) return null
  if (o.mode === 'that') return <HopThat o={o} />
  if (role !== 'ql') return null // 15/12 Uỷ ban: máy đã dừng gắn/gỡ tag, khối "chỉ báo" chỉ còn Quản lý xem
  const lech = o.tay.length + o.ganTay.length
  const le = (r: { luc: string; enrollment: EnrollmentSummary }, viec: string, nhan: string, k: string) => (
    <div className="row" key={k}><Ten e={r.enrollment} /><div className="viec">{viec}<div className="meta">thấy lúc {r.luc}</div></div><div><span className="pill p-warn">{nhan}</span></div></div>
  )
  return (
    <details className="tk-hop" open>
      <summary>Máy tập gắn, gỡ tag Bảo lưu <span className="pill p-mute">chỉ báo, không làm</span> · định gắn <b>{o.gan}</b> (khớp {o.ganKhop}) · định gỡ <b>{o.thao}</b> (khớp {o.thaoKhop}){lech ? <> · người làm mà máy không định <b>{lech}</b></> : null}</summary>
      <p className="meta" style={{ margin: '6px 14px 8px' }}>Máy chưa đổi tag nào trên Pancake. Giáo viên vẫn gắn, CSKH vẫn gỡ tag tay như cũ. Cột giữa là việc máy sẽ làm nếu được bật, cột phải là thực tế trên Pancake. Máy đọc Pancake lần cuối {o.read}{o.mang != null ? `, ${o.mang} hội thoại đang mang tag Bảo lưu` : ''}.</p>
      <div className="list">
        {o.rows.length ? o.rows.map((r) => (
          <div className="row" key={r.id}><Ten e={r.enrollment} /><div className="viec">{r.ly}<div className="meta">máy ghi {r.luc}</div></div><div><span className={`pill ${r.tone}`}>{r.real}</span></div></div>
        )) : <div className="trong-list">Máy chưa có ý định nào: hồ sơ và tag đang khớp nhau.</div>}
        {o.tay.map((r, i) => le(r, 'Máy không định gỡ: hồ sơ còn đợt bảo lưu đang chạy', 'Người đã gỡ tag', 'tay' + i))}
        {o.ganTay.map((r, i) => le(r, 'Máy không định gắn: hồ sơ không có đợt bảo lưu nào đang chạy', 'Người đã gắn tag', 'gan' + i))}
      </div>
    </details>
  )
}
