// Quản lý · Nhật ký: chép theo renderLog bản gốc. Đọc nhật ký chung (đăng nhập, lưu, gửi, cấp mã, các việc Đăng ký ca).
import { useNhatKy } from '../api'

export function NhatKy() {
  const q = useNhatKy()
  return (
    <>
      <section className="card board" aria-label="Nhật ký" style={{ gridColumn: '1 / -1' }}>
        <div className="board-head"><h2>Nhật ký</h2></div>
        {q.data ? <ul className="log">{q.data.map((x, i) => <li key={i}><span className="tm">{x.tm}</span><span className={x.xau ? 'bad' : ''}><b>{x.ai}</b> · {x.viec}</span></li>)}</ul> : <p className="muted">Đang tải…</p>}
      </section>
    </>
  )
}
