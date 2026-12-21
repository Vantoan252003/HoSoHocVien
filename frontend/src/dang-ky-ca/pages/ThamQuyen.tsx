// Quản lý · Thẩm quyền tác vụ: chép theo renderQuyen bản gốc. Bật/tắt từng tác vụ cho từng GV; Check trình độ
// quyết định ai được máy xếp phụ trách check ở các giờ đang trực.
import { useGhi, useTuan } from '../api'
import { TAC } from '../luat'
import { toast } from '../toast'
import { useTuanDangXem } from '../tuan'

export function ThamQuyen() {
  const { tuan } = useTuanDangXem()
  const t = useTuan(tuan).data
  const doi = useGhi<{ sid: string; task: string; on: boolean }>('/ca/quyen')
  if (!t?.ds || !t.quyen) return <p className="muted">Đang tải…</p>
  const quyen = t.quyen, ck = Object.values(t.check || {})
  const luot = (n: string) => ck.filter((v) => v.n === n).length
  const bat = t.ds.filter((g) => quyen[g.ten]?.check).length
  return (
    <>
      <section className="card board" aria-label="Thẩm quyền tác vụ">
        <div className="board-head"><h2>Thẩm quyền tác vụ</h2><span className="muted">{bat}/{t.ds.length} GV đang bật Check trình độ</span></div>
        <div style={{ overflowX: 'auto' }}><table className="quyen"><thead><tr><th>GV</th>{TAC.map(([k, tx]) => <th key={k} className={k === 'check' ? 'hl' : ''} title={k === 'check' ? 'Máy chỉ xếp check cho GV đang bật quyền này và đang trực giờ đó. Tắt giữa tuần thì các giờ người đó phụ trách được xếp lại ngay.' : 'Hiện chỉ ghi nhận, chưa ảnh hưởng gì.'}>{tx}</th>)}<th>Lượt check<br />tuần {t.ngay[0]}</th></tr></thead><tbody>
          {t.ds.map((g) => (
            <tr key={g.id}><td>{g.ten}</td>
              {TAC.map(([k, tx]) => {
                const on = !!quyen[g.ten]?.[k]
                return <td key={k}><button className={'sw ' + (k === 'check' ? 'ck' : '')} role="switch" aria-checked={on} aria-label={`${tx} của ${g.ten}`} disabled={doi.isPending}
                  onClick={() => doi.mutate({ sid: g.id, task: k, on: !on }, { onSuccess: () => toast(`${!on ? 'Đã bật' : 'Đã tắt'} quyền ${tx} của ${g.ten}.${k === 'check' ? ' Lịch check đã cập nhật.' : ''}`) })} /></td>
              })}
              <td className="num">{luot(g.ten) || ''}</td></tr>
          ))}
        </tbody></table></div>
      </section>
      <aside>
        <section className="card panel"><p className="note" style={{ margin: 0 }}>Máy chỉ xếp check cho GV đang bật Check và đang trực giờ đó. Các cột khác hiện chỉ ghi nhận.</p></section>
      </aside>
    </>
  )
}
