// Kiểm soát: việc cần để mắt, việc Quản lý tự quyết, nhắc trả bài mỗi ngày, số liệu còn thiếu.
import { Link } from 'react-router-dom'
import { fmt } from '../../core/lib/format'
import { useSession } from '../../core/session'
import { useKiemSoat } from '../api'
import { BieuDoCot } from '../BieuDoCot'
import { DeMat, SoToi, Tai } from '../manh'
import { MAU_NAY, MAU_SO, phanTram, so } from '../so'

export function KiemSoatPage() {
  const { data: d, error } = useKiemSoat()
  const { setRole } = useSession()
  if (!d) return <Tai loi={error} />
  const { quanLy: q, cskh: c } = d
  const thieu = (n: number, don: number) => <td className="so">{n ? <>{so(n)} <span className="meta">({phanTram(n, don) || '<1'}%)</span></> : <span className="meta">0</span>}</td>
  return (
    <div className="gd">
      <div className="gd-dau"><span className="meta">Tới hôm nay {fmt(d.homNay)}</span><SoToi t={d.so} /></div>
      <div className="gd-doi">
        <section className="card"><h3>Cần để mắt</h3><DeMat ds={d.deMat} /></section>
        <section className="card">
          <h3>Quản lý tự quyết {q.tu && <span className="meta">từ {fmt(q.tu)}</span>}</h3>
          {q.bang.length ? (
            <div className="gd-cuon"><table className="dot">
              <thead><tr><th />{q.ai.map((a) => <th key={a} className="so">{a}</th>)}</tr></thead>
              <tbody>{q.bang.map((b) => <tr key={b.viec}><td>{b.viec}</td>{b.n.map((n, i) => <td key={i} className="so">{n || <span className="meta">0</span>}</td>)}</tr>)}</tbody>
            </table></div>
          ) : <p className="meta">Chưa có việc nào.</p>}
          <p style={{ margin: '10px 0 0' }}><Link className="lk" to="/san-pham" onClick={() => setRole('ql')}>Sản phẩm & giá →</Link></p>
        </section>
      </div>
      {q.moiNhat.length > 0 && (
        <section className="card">
          <h3>Việc mới nhất</h3>
          <div className="gd-cuon"><table className="dot gd-nk">
            <tbody>{q.moiNhat.map((x, i) => (
              <tr key={i}><td className="meta">{x.luc.slice(8, 10)}/{x.luc.slice(5, 7)} {x.luc.slice(11, 16)}</td><td>{x.ai}</td><td>{x.viec}</td><td>{x.chiTiet}{x.n > 1 && <b> · {so(x.n)} học viên</b>}</td></tr>
            ))}</tbody>
          </table></div>
        </section>
      )}
      <div className="gd-doi">
        {c.nhac.length > 0 && (
          <section className="card">
            <h3>CSKH nhắc trả bài mỗi ngày</h3>
            <BieuDoCot
              ten="Số học viên tới hạn nhắc mỗi ngày, chia đã xử lý và chưa xử lý" hien={so} cao={210}
              ds={c.nhac.map((x) => ({
                ten: x.ngay, nhan: x.ngay, ghi: x.nghi ? 'đợt nghỉ nhắc' : x.rot === null ? 'đang làm' : undefined,
                cot: [{ doan: [{ ten: 'Đã xử lý', v: x.xuLy, mau: MAU_NAY }, { ten: 'Chưa xử lý trong ngày', v: x.rot ?? Math.max(0, x.toiHan - x.xuLy), mau: MAU_SO }] }],
              }))}
            />
            <p className="gd-ghi" style={{ marginTop: 8 }}>Việc CSKH tự đánh dấu tay mà máy chưa thấy tin: <b>{so(c.danhDauTay.tong)}</b>{c.danhDauTay.ai.length > 0 && ` (${c.danhDauTay.ai.map((a) => `${a.ten} ${a.n}`).join(', ')})`}</p>
          </section>
        )}
        {d.dayDu.length > 0 && (
          <section className="card">
            <h3>Sheet Sales còn thiếu</h3>
            <div className="gd-cuon"><table className="dot">
              <thead><tr><th>Tháng</th><th className="so">Đơn</th><th className="so">Thiếu khu vực</th><th className="so">Thiếu nguồn</th><th className="so">Thiếu tình trạng giao</th></tr></thead>
              <tbody>{d.dayDu.map((x) => <tr key={x.thang}><td>{x.thang}</td><td className="so">{so(x.don)}</td>{thieu(x.khuVuc, x.don)}{thieu(x.nguon, x.don)}{thieu(x.giao, x.don)}</tr>)}</tbody>
            </table></div>
          </section>
        )}
      </div>
    </div>
  )
}
