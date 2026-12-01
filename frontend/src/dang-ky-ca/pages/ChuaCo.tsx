// Tab chưa chuyển sang bản mới: giữ chỗ để thanh tab giống bản gốc.
export function ChuaCo({ ten }: { ten: string }) {
  return (
    <section className="card board" aria-label={ten}>
      <div className="board-head"><h2>{ten}</h2></div>
      <p className="muted" style={{ margin: 0 }}>Phần này chưa chuyển sang bản mới. Tạm thời xem ở bản cũ.</p>
    </section>
  )
}
