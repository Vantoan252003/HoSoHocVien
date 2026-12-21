// Quản lý · Độ phủ cả đội: chép theo renderQL + formTang bản gốc. Bảng nhiệt số người trực từng giờ, bấm ô xem ai trực;
// sau khi chốt thì thêm GV tăng ca vào ô đó. Bên phải: danh sách GV, nút Chốt lịch tuần, luật đã chốt.
import { useEffect, useRef, useState } from 'react'
import { Ava } from '../../core/shell/Ava'
import { canCa, useGhi, useTuan, type Tuan } from '../api'
import { CA, daQua, HS_CHON, hsTxt, key, khoangGio, lbl, ngayCua, SLOTS, THU } from '../luat'
import { toast } from '../toast'
import { useTuanDangXem } from '../tuan'
import { DemNguoc, Hoi, Pill, useHep } from './bits'
import { TraVe } from './TraVe'

export function DoPhu() {
  const { tuan } = useTuanDangXem()
  const q = useTuan(tuan)
  if (!q.data?.ds) return <p className="muted">Đang tải…</p>
  return <Bang key={q.data.tuan} t={q.data} />
}

type GvDs = NonNullable<Tuan['ds']>[number]
type QlSua = { tuan: string; sid: string; them?: number[]; bo?: number[]; hs?: string; ly?: string; tang?: boolean; hoanTac?: boolean }
type VuaBo = { sid: string; ten: string; k: number; hs: string; tang: boolean; het: number }

/** Thầy 19/12: giờ đã qua GV không tự xin đổi, Quản lý sửa. Bỏ một giờ của GV: lý do bắt buộc, nút đỏ, Hoàn tác 10 giây. */
function BoGio({ t, k, g, xong, quayLai }: { t: Tuan; k: number; g: GvDs; xong: (v: VuaBo) => void; quayLai: () => void }) {
  const [ly, datLy] = useState('')
  const sua = useGhi<QlSua, { ok: boolean; ten: string; txt: string }>('/ca/ql-sua')
  const r = g.rieng[String(k)]
  return (
    <div className="confirm" role="alert"><span>Bỏ <b>{g.ten}</b> khỏi {THU[ngayCua(k)]} {t.ngay[ngayCua(k)]} · {lbl(SLOTS[k % 100].h)}?</span>
      <textarea className="ql-ly" rows={2} aria-label="Lý do bỏ giờ" placeholder="Lý do (bắt buộc)" autoFocus value={ly} onChange={(e) => datLy(e.currentTarget.value)} />
      <div className="actions">
        <button className="btn danger" disabled={ly.trim().length < 3 || sua.isPending} onClick={() => sua.mutate({ tuan: t.tuan, sid: g.id, bo: [k], ly }, {
          onSuccess: () => xong({ sid: g.id, ten: g.ten, k, hs: r ? String(r) : 'tu', tang: g.tang.includes(k), het: Date.now() + 10_000 }),
        })}>Bỏ giờ</button>
        <button className="btn" onClick={quayLai}>Quay lại</button>
      </div>
    </div>
  )
}

function HoanTac({ t, v, xong }: { t: Tuan; v: VuaBo; xong: () => void }) {
  const [con, datCon] = useState(Math.max(0, Math.ceil((v.het - Date.now()) / 1000)))
  const sua = useGhi<QlSua, { ok: boolean; ten: string; txt: string }>('/ca/ql-sua')
  useEffect(() => {
    const id = setInterval(() => { const s = Math.ceil((v.het - Date.now()) / 1000); if (s <= 0) xong(); else datCon(s) }, 250)
    return () => clearInterval(id)
  }, [v, xong])
  return (
    <div className="warn" role="status" style={{ marginBottom: 10 }}><div className="ok">Đã bỏ {v.ten} khỏi {THU[ngayCua(v.k)]} {t.ngay[ngayCua(v.k)]} · {lbl(SLOTS[v.k % 100].h)}.{' '}
      <button className="btn" disabled={sua.isPending} onClick={() => sua.mutate({ tuan: t.tuan, sid: v.sid, them: [v.k], hs: v.hs, tang: v.tang, hoanTac: true }, {
        onSuccess: () => { xong(); toast(`Đã hoàn tác, ${v.ten} trở lại giờ này.`) },
      })}>Hoàn tác ({con} giây)</button></div></div>
  )
}

function FormTang({ t, k, ds }: { t: Tuan; k: number; ds: GvDs[] }) {
  const [f, datF] = useState({ sid: '', len: 1, hs: 'tu', sua: false, ly: '' })
  const tang = useGhi<{ tuan: string; sid: string; k: number; len: number; hs: string; ly: string }, { moi: number; txt: string }>('/ca/tang-ca')
  const sua = useGhi<QlSua, { ok: boolean; ten: string; txt: string }>('/ca/ql-sua')
  const si = k % 100, ngoai = ds.filter((g) => !g.sel.includes(k)), maxLen = Math.min(4, SLOTS.length - si)
  const sid = ngoai.some((g) => g.id === f.sid) ? f.sid : ''
  const len = f.len > maxLen ? 1 : f.len
  const kh = (n: number) => khoangGio(Array.from({ length: n }, (_, i) => SLOTS[si + i].h))
  // BÍ THƯ 19/12 (vá lượt 29): tăng ca vào giờ đã qua phải có lý do như Sửa lịch; giờ chưa tới giữ như cũ
  const qua = Array.from({ length: len }, (_, i) => k + i).some((x) => daQua(t.tuan, x))
  const canLy = f.sua || qua
  const them = () => {
    const ten = ds.find((g) => g.id === sid)?.ten || ''
    if (f.sua) {
      sua.mutate({ tuan: t.tuan, sid, them: Array.from({ length: len }, (_, i) => k + i), hs: f.hs, ly: f.ly }, {
        onSuccess: (r) => { toast(`Đã sửa lịch ${ten}: ${r.txt}.`); datF((x) => ({ ...x, sid: '', ly: '' })) },
      })
      return
    }
    tang.mutate({ tuan: t.tuan, sid, k, len, hs: f.hs, ly: qua ? f.ly : '' }, {
      onSuccess: (r) => { toast(r.moi ? `Đã thêm ${ten} vào ${r.txt} (${hsTxt(f.hs)}).` : `${ten} đã có sẵn các giờ này.`); datF((x) => ({ ...x, sid: '', ly: '' })) },
    })
  }
  return (
    <div className="tang"><h4>{f.sua ? 'Thêm GV vào lịch' : 'Thêm GV tăng ca'}</h4>
      <div className="seg sm" role="group" aria-label="Cách thêm" style={{ margin: '6px 0 2px' }}>
        <button aria-pressed={!f.sua} onClick={() => datF({ ...f, sua: false })}>Tăng ca</button>
        <button aria-pressed={f.sua} title="Sửa lịch GV, kể cả giờ đã qua. Bắt buộc lý do, không đánh dấu tăng ca." onClick={() => datF({ ...f, sua: true })}>Sửa lịch</button>
      </div>
      <label className="lb" htmlFor="tc-n">GV</label>
      <select id="tc-n" value={sid} onChange={(e) => datF({ ...f, sid: e.target.value })}>
        <option value="">— Chọn GV —</option>
        {ngoai.map((g) => <option key={g.id} value={g.id}>{g.ten} · {g.tt === 'chua' ? 'chưa có lịch' : g.sel.length + 'h'}</option>)}
      </select>
      <label className="lb" htmlFor="tc-len">Số giờ</label>
      <select id="tc-len" value={len} onChange={(e) => datF({ ...f, len: +e.target.value })}>
        {Array.from({ length: maxLen }, (_, i) => <option key={i} value={i + 1}>{i + 1} giờ · {kh(i + 1)}</option>)}
      </select>
      <span className="lb">Hệ số</span>
      <div className="seg sm" role="group" aria-label="Hệ số">{HS_CHON.map(([v, tx]) => <button key={v} data-tchs={v} aria-pressed={f.hs === v} onClick={() => datF({ ...f, hs: v })}>{tx}</button>)}</div>
      {canLy && <><label className="lb" htmlFor="tc-ly">{f.sua ? 'Lý do (bắt buộc)' : 'Lý do (bắt buộc vì giờ đã qua)'}</label>
        <textarea id="tc-ly" className="ql-ly" rows={2} placeholder="VD: GV làm bù, đã báo trong nhóm" value={f.ly} onChange={(e) => datF({ ...f, ly: e.currentTarget.value })} /></>}
      <button className="btn pri" id="tc-ok" style={{ marginTop: 10, width: '100%' }} disabled={!sid || tang.isPending || sua.isPending || (canLy && f.ly.trim().length < 3)} onClick={them}>Thêm vào lịch</button>
    </div>
  )
}

function Bang({ t }: { t: Tuan }) {
  const ds = t.ds!
  const hep = useHep()
  const [day, datDay] = useState(0)
  const [pick, datPick] = useState<number | null>(null)
  const [hoiChot, datHoiChot] = useState(false)
  const [boAi, datBoAi] = useState<string | null>(null)
  const [vuaBo, datVuaBo] = useState<VuaBo | null>(null)
  // Uỷ ban lượt 29 (c): trên điện thoại khung chi tiết nằm dưới lưới ⇒ bấm ô thì cuộn tới, thấy ngay nút Bỏ
  const oChiTiet = useRef<HTMLElement>(null)
  useEffect(() => {
    if (hep && pick !== null) oChiTiet.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [hep, pick])
  const chot = useGhi<{ tuan: string }>('/ca/chot')
  const khoa = t.khoa
  const cols = hep ? [day] : [0, 1, 2, 3, 4, 5, 6]
  const tpl = { gridTemplateColumns: `62px repeat(${cols.length},minmax(0,1fr))` }
  const dem = (k: number) => ds.reduce((n, g) => n + (g.tt !== 'chua' && g.sel.includes(k) ? 1 : 0), 0)

  let thieuTong = 0
  for (let d = 0; d < 7; d++) SLOTS.forEach((s, si) => { if (dem(key(d, si)) < canCa(t, s.ci)) thieuTong++ })
  const daGui = ds.filter((g) => g.tt === 'gui').length
  const soYc = ds.filter((g) => g.yc).length
  const tenNgan = t.ten.replace(/\/\d{4}$/, '')

  const ai = pick === null ? null : (() => {
    const d = Math.floor(pick / 100), si = pick % 100, list = ds.filter((g) => g.tt !== 'chua' && g.sel.includes(pick)), ck = t.check?.[String(pick)]
    return (
      <section className="card panel" ref={oChiTiet}><h3>{THU[d]} {t.ngay[d]} · {lbl(SLOTS[si].h)}</h3>
        {vuaBo && <HoanTac key={vuaBo.het} t={t} v={vuaBo} xong={() => datVuaBo(null)} />}
        {list.length ? <ul className="who">{list.map((g) => <li key={g.id}><span className="ten-ava"><Ava ten={g.ten} px={20} />{g.ten}</span> <Pill t={g.tt} />
          {khoa && boAi !== g.id && <button className="btn sm ql-bo" aria-label={`Bỏ ${g.ten} khỏi giờ này`} title="Bỏ giờ này khỏi lịch GV (kể cả giờ đã qua). Bắt buộc lý do." onClick={() => datBoAi(g.id)}>Bỏ</button>}
          {khoa && boAi === g.id && <BoGio t={t} k={pick!} g={g} quayLai={() => datBoAi(null)} xong={(v) => { datBoAi(null); datVuaBo(v) }} />}
        </li>)}</ul> : <p className="muted" style={{ margin: 0 }}>Chưa ai đăng ký khung này.</p>}
        <p className="note">Cần {canCa(t, SLOTS[si].ci)} người. Phụ trách check: {ck ? ck.n + (ck.muon ? ' (mượn giờ sau)' : '') : 'chưa có'}. Gồm cả lịch còn nháp.</p>
        {khoa && <FormTang key={pick} t={t} k={pick} ds={ds} />}
      </section>
    )
  })()

  return (
    <>
      <section className="card board" aria-label="Độ phủ cả đội">
        <div className="board-head"><h2>Độ phủ cả đội</h2>{khoa ? <Pill t="chot" /> : <span className="pill nhap">Đang nhận đăng ký</span>}
          {!khoa && <span className="muted">Hạn gửi {t.hanTxt} · <DemNguoc han={Date.parse(t.han)} /><Hoi chu={t.luat?.moTa.han} nhan="Luật hạn gửi lịch" /></span>}</div>
        {/* Q11 (a) thầy 19/12: tự duyệt bỏ giờ làm thiếu người vẫn duyệt, Quản lý thấy ở đây để bù (tăng ca) */}
        {!!t.thieuTuDuyet?.length && <div className="warn" id="thieu-tu-duyet" style={{ margin: '8px 0' }}><div>Đổi giờ tự duyệt làm thiếu người:{' '}
          {t.thieuTuDuyet.map((x, i) => <span key={x.k}>{i > 0 && ', '}<button className="lk-phieu" onClick={() => { datDay(ngayCua(x.k)); datPick(x.k); datBoAi(null) }}>{x.txt}</button> ({x.n} bỏ, còn {x.co}/{x.can})</span>)}</div></div>}
        <TraVe ds={t.traVe} />
        <div className="stats">
          <div className="stat"><b className="num">{daGui}/{ds.length}</b><span>GV đã gửi lịch</span></div>
          <div className={'stat ' + (thieuTong ? 'bad' : '')}><b className="num">{thieuTong}</b><span>giờ thiếu người</span></div>
          <div className={'stat ' + (soYc ? 'bad' : '')}><b className="num">{soYc}</b><span>yêu cầu đổi giờ chờ duyệt</span></div>
        </div>
        <div className="legend"><span><i style={{ background: 'var(--heat-0)' }} />Không ai</span><span><i style={{ background: 'var(--heat-1)' }} />Thiếu</span><span><i style={{ background: 'var(--heat-2)' }} />Đủ</span><span><i style={{ background: 'var(--heat-3)' }} />Dư</span><Hoi chu={t.luat?.moTa.can} nhan="Luật số người cần" /></div>
        <div className="days" role="group" aria-label="Chọn ngày">{THU.map((tx, d) => {
          const thieu = SLOTS.reduce((n, s, si) => n + (dem(key(d, si)) < canCa(t, s.ci) ? 1 : 0), 0)
          return <button key={d} data-day={d} aria-pressed={d === day} className={thieu ? 'bad' : ''} onClick={() => datDay(d)}><b>{tx}</b><span>{t.ngay[d]} · {thieu ? `thiếu ${thieu} giờ` : 'đủ người'}</span></button>
        })}</div>
        <div className="grid" style={tpl} title={khoa ? 'Bấm một ô để xem ai trực hoặc thêm GV tăng ca' : 'Bấm một ô để xem ai trực'}>
          <div />
          {cols.map((d) => <div key={'h' + d} className="gh">{THU[d]}<small className="num">{t.ngay[d]}</small></div>)}
          {CA.map((c, ci) => [
            <div key={'ca' + ci} className="ca" style={tpl}><div className="ca-lbl">{c.ten} <span className={'tag ' + (c.chieu ? 'c' : '')}>cần {canCa(t, ci)}</span></div>{cols.map((d) => <div key={d} />)}</div>,
            ...SLOTS.flatMap((s, si) => s.ci !== ci ? [] : [
              <div key={'sl' + si} className="sl num">{lbl(s.h)}</div>,
              ...cols.map((d) => {
                const k = key(d, si), n = dem(k), need = canCa(t, ci), lv = n === 0 ? 0 : n < need ? 1 : n === need ? 2 : 3
                return <button key={k} className={`heat h${lv} num`} data-pick={k} aria-pressed={pick === k} aria-label={`${THU[d]} ${lbl(s.h)}: ${n} người, cần ${need}`} onClick={() => { datPick(pick === k ? null : k); datBoAi(null) }}>{n}/{need}</button>
              }),
            ]),
          ])}
        </div>
      </section>
      <aside>
        {ai}
        <section className="card panel"><h3>GV</h3>
          <div className="gv">{ds.map((g) => {
            const vu = Math.max(0, g.sel.length - 30), tt = khoa && g.tt !== 'chua' ? 'chot' : g.tt
            return <div key={g.id} className="gv-row"><span className="nm">{g.ten}{g.yc && <> <span className="fl v">xin đổi giờ</span></>}{vu > 0 && <> <span className="fl v">vượt 30h</span></>}</span><span className="num">{g.sel.length}h</span><Pill t={tt} /></div>
          })}</div>
          <div className="actions" style={{ marginTop: 12 }}><button className="btn pri" id="chot" disabled={khoa} onClick={() => datHoiChot(true)}>{khoa ? 'Đã chốt lịch tuần' : 'Chốt lịch tuần'}</button></div>
          {hoiChot && !khoa && (
            <div className="confirm" role="alert"><span>{ds.length - daGui ? `Còn ${ds.length - daGui} GV chưa gửi. ` : ''}Chốt xong GV chỉ đổi giờ qua yêu cầu. Chốt lịch tuần?</span>
              <div className="actions">
                <button className="btn danger" id="chot-ok" disabled={chot.isPending} onClick={() => chot.mutate({ tuan: t.tuan }, { onSuccess: () => { datHoiChot(false); toast(`Đã chốt lịch tuần ${tenNgan}.`) } })}>Chốt lịch</button>
                <button className="btn" id="chot-no" onClick={() => datHoiChot(false)}>Để sau</button>
              </div>
            </div>
          )}
        </section>
      </aside>
    </>
  )
}
