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
        <div style={{ overflowX: 'auto' }}><table className="quyen"><thead><tr><th>GV</th>{TAC.map(([k, tx]) => <th key={k} className={k === 'check' ? 'hl' : ''}>{tx}</th>)}<th>Lượt check<br />tuần {t.ngay[0]}</th></tr></thead><tbody>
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
        <section className="card panel"><h3>Cách hoạt động</h3><ol className="open">
          <li>Máy chỉ xếp check trình độ cho GV đang bật quyền Check và đang trực giờ đó.</li>
          <li>Tắt quyền giữa tuần: các giờ người đó đang phụ trách được xếp lại cho người khác ngay.</li>
          <li>Các cột khác hiện chỉ ghi nhận, chưa ảnh hưởng gì.</li>
          <li>Mỗi lần bật hoặc tắt đều ghi vào Nhật ký.</li></ol></section>
        <section className="card panel"><h3>Lúc đầu</h3><p className="note" style={{ margin: 0 }}>Check trình độ tắt sẵn cho mọi người, các quyền khác bật hết. Thầy bật tắt lại theo đúng thực tế.</p></section>
      </aside>
    </>
  )
}
