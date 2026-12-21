// Tab Tổng quan: chép theo renderTQ của bản gốc (thay bảng "Dữ liệu tổng quan" của sheet).
// Bốn bảng: Hôm nay · Hết hạn trong 7 ngày tới · Tháng này · Theo trạng thái. Bấm một dòng để xem tên.
import { Fragment, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useOverview, useMeta } from '../api'
import type { PeopleBucket } from '../types'
import { GoiY } from '../../core/components/GocUi'
import { fmt, fmtS } from '../../core/lib/format'

const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
const TT_LIST = ['Đang học', 'Đang bảo lưu', 'Tạm dừng – nợ học phí', 'Sắp hết hạn', 'Hết hạn hôm nay', 'Đã hẹn ngày học', 'Chưa kích hoạt', 'Hết hạn kích hoạt', 'Đã hết hạn']
/** Dòng đang mở (S.tqMo), giữ lại khi đổi tab */
const nho = { mo: null as string | null }

const Dau = ({ GG }: { GG: string[] }) => <thead><tr><th />{GG.map((g) => <th key={g} className="so">{g}</th>)}<th className="so">Tổng</th></tr></thead>

export function OverviewPage() {
  const q = useOverview()
  const nav = useNavigate()
  const homNay = useMeta()?.today || ''
  const [mo, datMo0] = useState(nho.mo)
  const datMo = (v: string | null) => { nho.mo = v; datMo0(v) }
  if (!q.data) return <p className="meta">Đang tải…</p>
  const d = q.data
  const GG = d.packages // 12/12: gói lấy từ luật gói chung (máy chủ)

  const Hang = ({ ten, so, k }: { ten: ReactNode; so: number[]; k?: string }) => (
    <tr className={k ? 'bam' : undefined} onClick={k ? () => datMo(mo === k ? null : k) : undefined}>
      <td>{ten}</td>
      {so.map((n, i) => <td key={i} className="so">{n || <span className="meta">0</span>}</td>)}
      <td className="so"><b>{so.reduce((a, b) => a + b, 0)}</b></td>
    </tr>
  )
  const DanhSach = ({ k, b }: { k: string; b: PeopleBucket }) => mo !== k ? null : (
    <tr className="ds"><td colSpan={GG.length + 2}>{b.people.length ? b.people.map((h, i) => (
      <Fragment key={h.id}>{i > 0 && ' · '}<button className="lk" onClick={() => nav(`/hoc-vien/${h.studentId}`)}>{h.fb}</button> <span className="meta">{h.code} · {h.goi}</span></Fragment>
    )) : <span className="meta">Không có ai.</span>}</td></tr>
  )
  const dem = (c: Record<string, number>) => GG.map((g) => c[g] || 0)
  const nhom = (ten: string, k: string, b: PeopleBucket) => <><Hang ten={ten} so={dem(b.counts)} k={k} /><DanhSach k={k} b={b} /></>
  const ca7 = GG.map((g) => d.week.reduce((a, x) => a + (x.counts[g] || 0), 0))
  const [y, m] = homNay.split('-')
  const tt = Object.fromEntries(d.status.map((s) => [s.status, s]))
  const thu = (iso: string) => THU[new Date(iso + 'T00:00:00Z').getUTCDay()]

  return (
    <div className="tq">
      <section className="card"><h3>Hôm nay {fmt(homNay)}</h3>
        <table className="dot"><Dau GG={GG} /><tbody>
          {nhom('Đăng ký mới', 'moi', d.today.new)}
          {nhom('Gia hạn', 'gh', d.today.renew)}
          {nhom('Bắt đầu học', 'bd', d.today.start)}
          {nhom('Hết hạn hôm nay', 'hh', d.today.expire)}
        </tbody></table>
      </section>
      <section className="card"><h3>Hết hạn trong 7 ngày tới<GoiY t="Chỉ tính học viên đang học. Bấm một dòng để xem tên." /></h3>
        <table className="dot"><Dau GG={GG} /><tbody>
          {d.week.map((x) => <Fragment key={x.day}>{nhom(`${thu(x.day)} ${fmtS(x.day)}`, 'd' + x.day, x)}</Fragment>)}
          <Hang ten={<b>Cả 7 ngày</b>} so={ca7} />
        </tbody></table>
      </section>
      <section className="card"><h3>Tháng {+m}/{y} (tới hôm nay)</h3>
        <table className="dot"><Dau GG={GG} /><tbody>
          <Hang ten="Đăng ký mới" so={dem(d.month.new)} />
          <Hang ten="Gia hạn" so={dem(d.month.renew)} />
        </tbody></table>
      </section>
      <section className="card"><h3>Theo trạng thái<GoiY t={'Đếm theo hồ sơ, giống sheet: học viên gia hạn có hồ sơ cũ ở dòng "Đã hết hạn".'} /></h3>
        <table className="dot"><Dau GG={GG} /><tbody>
          {TT_LIST.map((t) => {
            const b = tt[t] || { counts: {}, total: 0, people: [] }
            return t === 'Đã hết hạn' ? <Hang key={t} ten={t} so={dem(b.counts)} /> : <Fragment key={t}>{nhom(t, 'tt' + t, b)}</Fragment>
          })}
          <Hang ten={<b>Tất cả hồ sơ</b>} so={dem(d.all)} />
        </tbody></table>
      </section>
    </div>
  )
}
