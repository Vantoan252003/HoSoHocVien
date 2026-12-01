// Quản lý · Đổi giờ: chép theo renderYC bản gốc. Duyệt yêu cầu đổi giờ của GV, đặt hệ số cho giờ thêm.
import { useState } from 'react'
import { useGhi, useTuan, type Tuan } from '../api'
import { CA, HS_CHON, SLOTS } from '../luat'
import { toast } from '../toast'
import { useTuanDangXem } from '../tuan'
import { Pill } from './bits'
import { DsDoi } from './DsDoi'

export function DoiGio() {
  const { tuan } = useTuanDangXem()
  const q = useTuan(tuan)
  if (!q.data?.ds) return <p className="muted">Đang tải…</p>
  return <Bang t={q.data} />
}

function Bang({ t }: { t: Tuan }) {
  const ds = t.ds!
  const [ycHs, datYcHs] = useState<Record<string, string>>({})
  const duyet = useGhi<{ tuan: string; sid: string; ok: boolean; hs: string }, { ok: boolean; ten: string }>('/ca/duyet-doi')
  const cho = ds.filter((g) => g.yc)
  const dem = (k: number) => ds.reduce((n, g) => n + (g.tt !== 'chua' && g.sel.includes(k) ? 1 : 0), 0)
  const xong = (sid: string) => datYcHs((x) => { const n = { ...x }; delete n[sid]; return n })

  return (
    <>
      <section className="card board" aria-label="Yêu cầu đổi giờ">
        <div className="board-head"><h2>Yêu cầu đổi giờ</h2>{t.khoa ? <Pill t="chot" /> : <span className="pill nhap">Chưa chốt</span>}<span className="muted">{cho.length} chờ duyệt</span></div>
        {cho.length ? (
          <div className="yc-ds">{cho.map((g) => {
            const y = g.yc!, c = ycHs[g.id] || 'tu'
            const thieu = y.bo.filter((k) => dem(k) - 1 < CA[SLOTS[k % 100].ci].can).length
            return (
              <div key={g.id} className="yc">
                <div className="yc-dau"><b>{g.ten}</b><span className="muted">{y.luc} · đang có {g.sel.length}h</span></div>
                <DsDoi them={y.them} bo={y.bo} ngay={t.ngay} />{y.ly && <p className="yc-ly">“{y.ly}”</p>}
                {thieu > 0 && <div className="warn"><div>Bỏ giờ thì {thieu} khung giờ bị thiếu người.</div></div>}
                {y.them.length > 0 && (
                  <div className="yc-hs"><span>Hệ số cho {y.them.length} giờ thêm</span>
                    <div className="seg sm" role="group" aria-label="Hệ số">{HS_CHON.map(([v, tx]) => <button key={v} data-ychs={`${g.ten}|${v}`} aria-pressed={c === v} onClick={() => datYcHs((x) => ({ ...x, [g.id]: v }))}>{tx}</button>)}</div>
                  </div>
                )}
                <div className="actions">
                  <button className="btn pri" disabled={duyet.isPending} onClick={() => duyet.mutate({ tuan: t.tuan, sid: g.id, ok: true, hs: c }, { onSuccess: () => { xong(g.id); toast(`Đã đồng ý đổi giờ cho ${g.ten}. Lịch đã cập nhật.`) } })}>Đồng ý</button>
                  <button className="btn" disabled={duyet.isPending} onClick={() => duyet.mutate({ tuan: t.tuan, sid: g.id, ok: false, hs: 'tu' }, { onSuccess: () => { xong(g.id); toast(`Đã từ chối yêu cầu của ${g.ten}.`) } })}>Từ chối</button>
                </div>
              </div>
            )
          })}</div>
        ) : <p className="muted" style={{ margin: 0 }}>Không có yêu cầu nào chờ duyệt. {t.khoa ? '' : 'Lịch chưa chốt nên GV vẫn tự sửa được.'}</p>}
      </section>
      <aside>
        <section className="card panel"><h3>Đã xử lý</h3>{t.daXuLy?.length ? <ul className="log">{t.daXuLy.map((x, i) => <li key={i}><span className="tm">{x.tm}</span><span><b>{x.n}</b> · {x.txt}</span></li>)}</ul> : <p className="muted" style={{ margin: 0 }}>Chưa có.</p>}</section>
        <section className="card panel"><h3>Hệ số</h3><ol className="open">
          <li>Tự tính: theo luật thường, Ca Chiều x1.5, sau mốc 30h cộng 0.5.</li>
          <li>Chọn x1.0 / x1.5 / x2.0: các giờ thêm tính đúng hệ số đó.</li>
          <li>Giờ bỏ thì bỏ luôn hệ số. Mọi lần duyệt đều ghi vào Nhật ký.</li></ol></section>
      </aside>
    </>
  )
}
