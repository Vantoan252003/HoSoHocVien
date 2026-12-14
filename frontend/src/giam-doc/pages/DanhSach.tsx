// Danh sách phía sau một dòng Cần để mắt. Đơn trong sheet không có tên khách ở đây: chỉ đúng tab và số dòng.
import { Link, useParams } from 'react-router-dom'
import { useDanhSach } from '../api'
import { Tai } from '../manh'
import { so } from '../so'

export function DanhSachPage() {
  const { ma = '' } = useParams()
  const { data: d, error } = useDanhSach(ma)
  return (
    <div className="gd">
      <div className="gd-dau"><Link className="lk" to="/giam-doc">← Toàn cảnh</Link></div>
      {!d ? <Tai loi={error} /> : (
        <section className="card">
          <h3>{d.ten} <span className="meta">{so(d.n)}{d.phu && ` · ${d.phu}`}</span></h3>
          <div className="gd-cuon"><table className="dot">
            <thead><tr>{d.cot.map((c) => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>{d.dong.map((r, i) => (
              <tr key={i}>{r.o.map((o, j) => <td key={j}>{j === 0 && r.sid ? <Link className="lk" to={'/hoc-vien/' + r.sid}>{o}</Link> : o}</td>)}</tr>
            ))}</tbody>
          </table></div>
        </section>
      )}
    </div>
  )
}
