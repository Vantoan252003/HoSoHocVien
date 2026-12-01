// Danh sách giờ thêm / bỏ của một yêu cầu đổi giờ (dsDoi bản gốc).
import { khoangGio, SLOTS, THU } from '../luat'

export function DsDoi({ them, bo, ngay }: { them: number[]; bo: number[]; ngay: string[] }) {
  if (!them.length && !bo.length) return <p className="muted" style={{ margin: 0 }}>Chưa đổi giờ nào. Bấm ô trên lưới để thêm hoặc bỏ giờ.</p>
  const dong = (ks: number[], cls: string, dau: string) => THU.map((t, d) => {
    const hs = ks.filter((k) => Math.floor(k / 100) === d).map((k) => SLOTS[k % 100].h)
    return hs.length ? <li key={cls + d} className={cls}><b>{dau}</b> {t} {ngay[d]} · {khoangGio(hs)} <span className="muted">({hs.length}h)</span></li> : null
  })
  return <ul className="doi">{dong(them, 'them', 'Thêm')}{dong(bo, 'bo', 'Bỏ')}</ul>
}
