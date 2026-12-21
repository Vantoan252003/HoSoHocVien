// Quản lý · Đổi giờ: chép theo renderYC bản gốc. Duyệt yêu cầu đổi giờ của GV, đặt hệ số cho giờ thêm.
import { useState } from 'react'
import { canCa, useGhi, useTuan, type Tuan } from '../api'
import { HS_CHON, SLOTS } from '../luat'
import { toast } from '../toast'
import { useTuanDangXem } from '../tuan'
import { Hoi, Pill } from './bits'
import { DsDoi } from './DsDoi'
import { TraVe } from './TraVe'

export function DoiGio() {
  const { tuan } = useTuanDangXem()
  const q = useTuan(tuan)
  // 16/12: vào ca sớm xin thêm giờ ở TUẦN ĐANG CHẠY; quản lý đang xem tuần khác thì yêu cầu tuần này vẫn hiện ở trên
  const nay = useTuan(q.data && q.data.tuanNay !== q.data.tuan ? q.data.tuanNay : tuan)
  if (!q.data?.ds) return <p className="muted">Đang tải…</p>
  const khac = nay.data?.ds && nay.data.tuan !== q.data.tuan && (nay.data.ds.some((g) => g.yc) || nay.data.nghiSomCho?.length) ? nay.data : null
  return <>{khac && <Bang t={khac} chiCho />}<Bang t={q.data} /></>
}

function Bang({ t, chiCho }: { t: Tuan; chiCho?: boolean }) {
  const ds = t.ds!
  const [ycHs, datYcHs] = useState<Record<string, string>>({})
  const duyet = useGhi<{ tuan: string; sid: string; ok: boolean; hs: string; ly?: string }, { ok: boolean; ten: string }>('/ca/duyet-doi')
  // 16/12: Từ chối mở ô lý do; người xin thấy lý do (web và Trợ lý)
  const [tuChoi, datTuChoi] = useState<{ sid: string; ly: string } | null>(null)
  const cho = ds.filter((g) => g.yc)
  const ns = t.nghiSomCho || []
  const duyetNs = useGhi<{ tuan: string; id: number; ok: boolean; ly?: string }, { ok: boolean; ten: string }>('/ca/duyet-nghi-som')
  const [tuChoiNs, datTuChoiNs] = useState<{ id: number; ly: string } | null>(null)
  const dem = (k: number) => ds.reduce((n, g) => n + (g.tt !== 'chua' && g.sel.includes(k) ? 1 : 0), 0)
  const xong = (sid: string) => { datYcHs((x) => { const n = { ...x }; delete n[sid]; return n }); datTuChoi(null) }

  return (
    <>
      <section className="card board" aria-label={'Yêu cầu đổi giờ' + (chiCho ? ' tuần ' + t.ten : '')} style={t.daXuLy?.length && !chiCho ? undefined : { gridColumn: '1 / -1' }}>
        <div className="board-head"><h2>Yêu cầu đổi giờ{chiCho && <> · tuần {t.ten}</>}<Hoi chu={t.luat?.moTa.doiGio} nhan="Luật đổi giờ" /></h2>{t.khoa ? <Pill t="chot" /> : <span className="pill nhap">Đang nhận đăng ký</span>}<span className="muted">{cho.length + ns.length} chờ duyệt</span></div>
        {ns.length > 0 && (
          <div className="yc-ds" aria-label="Xin nghỉ sớm">{ns.map((x) => (
            <div key={x.id} className="yc">
              <div className="yc-dau"><b>{x.n}</b><span className="pill nhap" title="Không tính lượt đổi giờ.">Xin nghỉ sớm</span><span className="muted">{x.luc}</span></div>
              <p style={{ margin: '4px 0' }}>Nghỉ {x.txt}. Đồng ý thì các giờ này bỏ khỏi lịch.</p>{x.ly && <p className="yc-ly">“{x.ly}”</p>}
              {!!x.thieu?.length && <div className="warn" style={{ margin: '6px 0' }}><div>Đồng ý thì thiếu người: {x.thieu.map((g) => `${g.txt} còn ${g.con}/${g.can}`).join(', ')}.</div></div>}
              <div className="actions">
                <button className="btn pri" disabled={duyetNs.isPending} onClick={() => duyetNs.mutate({ tuan: t.tuan, id: x.id, ok: true }, { onSuccess: () => toast(`Đã đồng ý cho ${x.n} nghỉ sớm.`) })}>Đồng ý</button>
                {tuChoiNs?.id !== x.id && <button className="btn" disabled={duyetNs.isPending} onClick={() => datTuChoiNs({ id: x.id, ly: '' })}>Từ chối</button>}
              </div>
              {tuChoiNs?.id === x.id && (
                <div className="yc-tc">
                  <textarea rows={2} aria-label="Lý do từ chối nghỉ sớm" placeholder="Lý do (GV thấy)" autoFocus value={tuChoiNs.ly} onChange={(e) => datTuChoiNs({ id: x.id, ly: e.currentTarget.value })} />
                  <div className="actions">
                    <button className="btn" disabled={duyetNs.isPending} onClick={() => duyetNs.mutate({ tuan: t.tuan, id: x.id, ok: false, ly: tuChoiNs.ly }, { onSuccess: () => { datTuChoiNs(null); toast(`Đã từ chối nghỉ sớm của ${x.n}.`) } })}>Từ chối</button>
                    <button className="btn" onClick={() => datTuChoiNs(null)}>Quay lại</button>
                  </div>
                </div>
              )}
            </div>
          ))}</div>
        )}
        {cho.length ? (
          <div className="yc-ds">{cho.map((g) => {
            const y = g.yc!, c = ycHs[g.id] || 'tu'
            const thieu = y.bo.filter((k) => dem(k) - 1 < canCa(t, SLOTS[k % 100].ci)).length
            return (
              <div key={g.id} className="yc">
                <div className="yc-dau"><b>{g.ten}</b>{y.nguon === 'tro-ly' && <span className="pill nhap" title="GV gửi từ Trợ lý lúc bấm vào ca sớm">Trợ lý</span>}<span className="muted">{y.luc} · đang có {g.sel.length}h{!y.nguon && t.luotGv?.[g.ten] ? ` · lượt ${t.luotGv[g.ten]}/${t.luat?.toiDa ?? ''} tuần này` : ''}</span></div>
                <DsDoi them={y.them} bo={y.bo} ngay={t.ngay} />{y.ly && <p className="yc-ly">“{y.ly}”</p>}
                {thieu > 0 && <div className="warn"><div>Bỏ giờ thì {thieu} giờ thiếu người.</div></div>}
                {y.them.length > 0 && (
                  <div className="yc-hs" title="Tự tính: Ca Chiều x1.5, sau mốc 30h cộng 0.5. Chọn x1.0 / x1.5 / x2.0 thì giờ thêm tính đúng hệ số đó. Giờ bỏ thì bỏ luôn hệ số."><span>Hệ số cho {y.them.length} giờ thêm</span>
                    <div className="seg sm" role="group" aria-label="Hệ số">{HS_CHON.map(([v, tx]) => <button key={v} data-ychs={`${g.ten}|${v}`} aria-pressed={c === v} onClick={() => datYcHs((x) => ({ ...x, [g.id]: v }))}>{tx}</button>)}</div>
                  </div>
                )}
                <div className="actions">
                  <button className="btn pri" disabled={duyet.isPending} onClick={() => duyet.mutate({ tuan: t.tuan, sid: g.id, ok: true, hs: c }, { onSuccess: () => { xong(g.id); toast(`Đã đồng ý đổi giờ cho ${g.ten}. Lịch đã cập nhật.`) } })}>Đồng ý</button>
                  {tuChoi?.sid !== g.id && <button className="btn" disabled={duyet.isPending} onClick={() => datTuChoi({ sid: g.id, ly: '' })}>Từ chối</button>}
                </div>
                {tuChoi?.sid === g.id && (
                  <div className="yc-tc">
                    <textarea rows={2} aria-label="Lý do từ chối" placeholder={y.nguon === 'tro-ly' ? 'Lý do (bắt buộc, GV thấy)' : 'Lý do (người xin thấy)'} autoFocus value={tuChoi.ly} onChange={(e) => datTuChoi({ sid: g.id, ly: e.currentTarget.value })} />
                    <div className="actions">
                      <button className="btn" disabled={duyet.isPending || (y.nguon === 'tro-ly' && !tuChoi.ly.trim())} title={y.nguon === 'tro-ly' ? 'Yêu cầu từ Trợ lý: ghi lý do mới từ chối được' : undefined} onClick={() => duyet.mutate({ tuan: t.tuan, sid: g.id, ok: false, hs: 'tu', ly: tuChoi.ly }, { onSuccess: () => { xong(g.id); toast(`Đã từ chối yêu cầu của ${g.ten}.`) } })}>Từ chối</button>
                      <button className="btn" onClick={() => datTuChoi(null)}>Huỷ</button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}</div>
        ) : null}
      </section>
      {t.daXuLy?.length && !chiCho ? <aside><section className="card panel"><h3>Đã xử lý</h3><ul className="log">{t.daXuLy.map((x, i) => <li key={i}><span className="tm">{x.tm}</span><span><b>{x.n}</b> · {x.txt}</span></li>)}</ul><TraVe ds={t.traVe} /></section></aside> : null}
      {!chiCho && !t.daXuLy?.length && t.traVe?.length ? <section className="card panel" style={{ gridColumn: '1 / -1' }}><TraVe ds={t.traVe} /></section> : null}
    </>
  )
}
