// Quản lý · Nhật ký: chép theo renderLog bản gốc. Đọc nhật ký chung (đăng nhập, lưu, gửi, cấp mã, các việc Đăng ký ca).
import { useNhatKy } from '../api'

export function NhatKy() {
  const q = useNhatKy()
  return (
    <>
      <section className="card board" aria-label="Nhật ký">
        <div className="board-head"><h2>Nhật ký</h2><span className="muted">Mọi lần đăng nhập, lưu, gửi, cấp mã đều được ghi lại.</span></div>
        {q.data ? <ul className="log">{q.data.map((x, i) => <li key={i}><span className="tm">{x.tm}</span><span className={x.xau ? 'bad' : ''}><b>{x.ai}</b> · {x.viec}</span></li>)}</ul> : <p className="muted">Đang tải…</p>}
      </section>
      <aside><section className="card panel"><h3>Để làm gì</h3><p className="note" style={{ margin: 0 }}>Lỡ mã bị lộ và có người đăng ký giùm, xem ở đây là biết lịch bị đổi lúc nào, bằng mã của ai. Bản thật ghi thêm từng giờ được thêm hay bỏ.</p></section></aside>
    </>
  )
}
