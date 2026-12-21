// Học viên: đang có bao nhiêu, 12 tuần tới ai hết hạn, khách học xong có quay lại không.
import { fmt, fmtS } from '../../core/lib/format'
import { GoiY } from '../../core/components/GocUi'
import { useHocVien } from '../api'
import { BieuDoCot } from '../BieuDoCot'
import { SoToi, Tai, Tien } from '../manh'
import { MAU_NAY, MAU_SO, phanTram, so } from '../so'

export function HocVienPage() {
  const { data: d, error } = useHocVien()
  if (!d) return <Tai loi={error} />
  const n = Object.fromEntries(d.trangThai.map((t) => [t.ten, t.n]))
  const o: [string, number, string?][] = [
    ['Đang học', d.dangHoc, n['Sắp hết hạn'] ? `${so(n['Sắp hết hạn'])} còn 10 ngày trở xuống` : undefined],
    ['Đang bảo lưu', d.baoLuu], ['Tạm dừng – nợ học phí', n['Tạm dừng – nợ học phí']], ['Đã hẹn ngày học', n['Đã hẹn ngày học']], ['Chưa kích hoạt', n['Chưa kích hoạt']], ['Hết hạn kích hoạt', n['Hết hạn kích hoạt']], ['Đã hết hạn', n['Đã hết hạn']],
  ]
  const tong = d.lich.reduce((a, x) => a + x.tong, 0)
  const gh = d.lich.reduce((a, x) => a + x.giaHan, 0)
  const max = Math.max(1, ...d.nhomKhach.map((q) => phanTram(q.quayLai, q.khach)))
  return (
    <div className="gd">
      <div className="gd-dau"><span className="meta" title="Đếm theo hồ sơ; Đã hết hạn gồm hồ sơ cũ của người đã gia hạn">Học viên tới hôm nay {fmt(d.homNay)}</span><SoToi t={d.so} /></div>
      <div className="gd-hang" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
        {o.map(([ten, v, phu]) => <section key={ten} className="card gd-o nua"><div className="gd-o-t">{ten}</div><div className="gd-o-s">{so(v || 0)}</div>{phu && <div className="gd-lech">{phu}</div>}</section>)}
      </div>
      <section className="card">
        <h3>Hết hạn 12 tuần tới <span className="meta">{so(tong)} hồ sơ, {so(gh)} đã gia hạn</span></h3>
        <BieuDoCot
          ten="Số học viên hết hạn từng tuần, chia đã gia hạn và chưa gia hạn" hien={so}
          ds={d.lich.map((x) => ({
            ten: `${fmtS(x.tu)}–${fmtS(x.den)}`, nhan: fmtS(x.tu),
            cot: [{ doan: [{ ten: 'Đã gia hạn', v: x.giaHan, mau: MAU_NAY }, { ten: 'Chưa gia hạn', v: x.tong - x.giaHan, mau: MAU_SO }] }],
          }))}
        />
      </section>
      {d.nhomKhach.length > 0 && (
        <section className="card">
          <h3>Khách mới quay lại trong 7 tháng<GoiY t="Khách mới của khoá Online, xếp theo quý mua lần đầu. Quay lại = mua thêm trong 7 tháng kể từ lần đầu. Tiền mỗi khách cũng tính trong 7 tháng đó. Nối các lần mua bằng số điện thoại hoặc Gmail trong sheet Sales." /></h3>
          <div className="gd-cuon"><table className="dot gd-xh">
            <thead><tr><th>Quý mua lần đầu</th><th className="so">Khách</th><th className="so">Quay lại</th><th className="so">Tiền mỗi khách</th></tr></thead>
            <tbody>{[...d.nhomKhach].reverse().map((q) => {
              const p = phanTram(q.quayLai, q.khach)
              const [y, k] = q.quy.split('-Q')
              return (
                <tr key={q.quy}>
                  <td><div className="gd-quy">Quý {k}/{y}</div>{q.du && <div className="gd-thanh"><i style={{ width: `${(100 * p) / max}%` }} /></div>}</td>
                  <td className="so">{so(q.khach)}</td>
                  {q.du ? <><td className="so">{p}% <span className="meta">({so(q.quayLai)})</span></td><td className="so"><Tien v={q.tien / q.khach} /></td></>
                    : <td className="so meta" colSpan={2}>chưa đủ thời gian</td>}
                </tr>
              )
            })}</tbody>
          </table></div>
        </section>
      )}
    </div>
  )
}
