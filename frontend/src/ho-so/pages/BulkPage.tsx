// Tab Cộng ngày hàng loạt (quản lý): chép theo renderCong của bản gốc (demo/ho-so-hoc-vien-thu.html).
// Trái: loại, số ngày, lý do, cộng cho ai (khoảng ngày hoặc dán mã). Phải: xem trước. Dưới: các đợt đã cộng, Hoàn tác.
// Máy chủ chọn học viên (bulk/check) đúng luật chonCong; trang chỉ vẽ và gửi.
import { useDebouncedValue } from '@mantine/hooks'
import { useState } from 'react'
import { useBatches, useMeta, usePreview, useWrite } from '../api'
import type { EnrollmentSummary } from '../types'
import { bao } from '../../core/components/GocUi'
import { OngNgay } from '../../core/components/OngNgay'
import { LOAI_THEM } from '../messages'
import { fmt } from '../../core/lib/format'
import { Ava } from '../../core/shell/Ava'

interface BulkOut { error: string; count: number; days: number | null; rows: (EnrollmentSummary & { end: string | null; endNew: string | null })[]; dup: number; missing: string[]; inactive: string[] }

/** Giữ lại khi đổi tab (S.cl bản gốc) */
const nho = {
  f: { loai: 'Nghỉ lễ', ngay: '', lydo: '', cach: 'khoang' as 'khoang' | 'ma', tu: '', den: '', goi: {} as Record<string, boolean> /* gói chưa bấm = đang chọn (mặc định chọn mọi gói của luật gói) */, boBL: false, ma: '', n: 8 },
}
type F = typeof nho.f

const AvaAi = ({ ai }: { ai: string }) => <span className="ten-ava"><Ava ten={String(ai).split(' · ')[0]} px={16} />{ai}</span>

export function BulkPage() {
  const [f, datF0] = useState<F>(nho.f)
  const GOI = (useMeta()?.packages || []).map((p) => p.code) // 12/12: gói lấy từ luật gói chung (máy chủ)
  const chonGoi = (g: string) => f.goi[g] !== false
  const datF = (p: Partial<F>) => datF0((o) => { const v = { ...o, n: 8, ...p }; nho.f = v; return v })
  const n = +f.ngay, okN = Number.isInteger(n) && n >= 1 && n <= 365 && f.ngay !== ''
  const body = {
    kind: f.loai, days: okN ? n : null, reason: f.lydo, mode: f.cach === 'khoang' ? 'range' : 'codes', from: f.tu || null, to: f.den || null,
    packages: GOI.filter(chonGoi), skipReserved: f.boBL, codes: f.ma, limit: f.n,
  }
  const [db] = useDebouncedValue(body, 150)
  const r = usePreview<BulkOut>(['bulk'], '/bulk/check', db).data
  const luu = useWrite<void, { count: number }>(() => ({ path: '/bulk', body: { ...body, reason: f.lydo.trim() } }))
  const lo = useBatches()
  const hoan = useWrite<number, { count: number }>((id) => ({ path: `/bulk/${id}/undo` }), { ok: (x) => `Đã hoàn tác cho ${x.count} học viên.` })
  const so = r && !r.error ? r.count : 0
  const duoc = okN && !!f.lydo.trim() && so > 0
  const cong = () => {
    if (!duoc || luu.isPending) return
    luu.mutate(undefined, {
      onSuccess: (x) => {
        bao(`Đã cộng ${n} ngày cho ${x.count} học viên.`)
        datF({ ngay: '', lydo: '', ma: '' })
      },
    })
  }

  return (
    <>
      <div className="grid2">
        <div className="card">
          <div className="fld"><span className="lbl">Loại</span>
            <div className="seg sm" style={{ flexWrap: 'wrap' }}>{Object.keys(LOAI_THEM).map((x) => (
              <button key={x} className={f.loai === x ? 'on' : ''} onClick={() => datF({ loai: x })}>{x}</button>
            ))}</div>
          </div>
          <div className="two fld">
            <div><label htmlFor="cl-n">Số ngày</label><input type="number" min={1} max={365} id="cl-n" value={f.ngay} onChange={(e) => datF({ ngay: e.currentTarget.value })} /></div>
            <div><label htmlFor="cl-l">Lý do</label><input id="cl-l" value={f.lydo} placeholder={LOAI_THEM[f.loai]} onChange={(e) => datF({ lydo: e.currentTarget.value })} /></div>
          </div>
          <div className="fld"><span className="lbl">Cộng cho ai</span>
            <div className="seg sm">
              <button className={f.cach === 'khoang' ? 'on' : ''} onClick={() => datF({ cach: 'khoang' })}>Ai đang học trong khoảng ngày</button>
              <button className={f.cach === 'ma' ? 'on' : ''} onClick={() => datF({ cach: 'ma' })}>Dán danh sách mã khoá</button>
            </div>
          </div>
          {f.cach === 'khoang' ? (
            <>
              <div className="two fld">
                <div><label htmlFor="cl-tu">Từ ngày</label><OngNgay id="cl-tu" value={f.tu} onChange={(v) => datF({ tu: v })} /></div>
                <div><label htmlFor="cl-den">Đến ngày</label><OngNgay id="cl-den" value={f.den} onChange={(v) => datF({ den: v })} /></div>
              </div>
              <div className="fld"><span className="lbl">Gói</span>
                <div className="xh">{GOI.map((g) => <button key={g} className={chonGoi(g) ? 'on' : ''} onClick={() => datF({ goi: { ...f.goi, [g]: !chonGoi(g) } })}>{g}</button>)}</div>
              </div>
              <label className="check"><input type="checkbox" checked={f.boBL} onChange={(e) => datF({ boBL: e.currentTarget.checked })} /> Bỏ qua học viên bảo lưu suốt khoảng ngày này</label>
            </>
          ) : (
            <div className="fld"><label htmlFor="cl-ma">Mã khoá</label>
              <textarea id="cl-ma" rows={4} value={f.ma} placeholder="Dán mã khoá, cách nhau bằng dấu phẩy hoặc xuống dòng. VD: A05101, A05102" onChange={(e) => datF({ ma: e.currentTarget.value })} /></div>
          )}
          <button className="btn lon" id="clLuu" disabled={!duoc || luu.isPending} onClick={cong}>{so && okN ? `Cộng ${n} ngày cho ${so} học viên` : 'Cộng ngày'}</button>
        </div>
        <aside className="card" id="clXem">
          <h3>Xem trước</h3>
          {!r ? null : r.error ? <p className="meta">{r.error}</p> : (
            <>
              <p style={{ margin: '0 0 8px' }}>Sẽ cộng <b>{okN ? n : '?'} ngày {f.loai.toLowerCase()}</b> cho <b>{r.count}</b> học viên.</p>
              {r.dup > 0 && <div className="canh">{r.dup} học viên đã có lý do "{f.lydo.trim()}", bỏ qua để không cộng hai lần.</div>}
              {r.missing.length > 0 && <div className="canh">Không thấy mã: {r.missing.join(', ')}</div>}
              {r.inactive.length > 0 && <div className="canh">{r.inactive.length} học viên chưa kích hoạt, chưa cộng được: {r.inactive.join(', ')}</div>}
              <div className="list">{r.rows.length ? r.rows.map((h) => (
                <div key={h.id} className="row" style={{ gridTemplateColumns: '1fr auto' }}>
                  <div><b>{h.fb}</b><div className="meta">{h.code} · {h.goi}</div></div>
                  <div className="meta" style={{ textAlign: 'right' }}>{fmt(h.end)}{okN && <> → <b>{fmt(h.endNew)}</b></>}</div>
                </div>
              )) : <div className="trong-list">Không có học viên nào.</div>}</div>
              {r.count > r.rows.length && (
                <div style={{ textAlign: 'center', marginTop: 8 }}><button className="lk" onClick={() => datF({ n: f.n + 40 })}>Xem thêm ({r.count - r.rows.length})</button></div>
              )}
            </>
          )}
        </aside>
      </div>
      {!!lo.data?.length && (
        <section className="nhom">
          <h2>Đã cộng hàng loạt <span className="n">{lo.data.length}</span></h2>
          <div className="list">{lo.data.map((l) => (
            <div key={l.id} className="row">
              <div><b>{l.days} ngày {l.kind.toLowerCase()}</b><div className="meta">{l.reason}</div></div>
              <div className="viec">{l.count} học viên · <AvaAi ai={l.by} /> · {fmt(l.on)}</div>
              <div><button className="lk" disabled={hoan.isPending} onClick={() => hoan.mutate(l.id)}>Hoàn tác</button></div>
            </div>
          ))}</div>
        </section>
      )}
    </>
  )
}
