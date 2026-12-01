// Quản lý · Độ phủ cả đội: chép theo renderQL + formTang bản gốc. Bảng nhiệt số người trực từng giờ, bấm ô xem ai trực;
// sau khi chốt thì thêm GV tăng ca vào ô đó. Bên phải: danh sách GV, nút Chốt lịch tuần, luật đã chốt.
import { useState } from 'react'
import { Ava } from '../../core/shell/Ava'
import { useGhi, useTuan, type Tuan } from '../api'
import { CA, HS_CHON, hsTxt, key, khoangGio, lbl, SLOTS, THU } from '../luat'
import { toast } from '../toast'
import { useTuanDangXem } from '../tuan'
import { DemNguoc, Pill, useHep } from './bits'

export function DoPhu() {
  const { tuan } = useTuanDangXem()
  const q = useTuan(tuan)
  if (!q.data?.ds) return <p className="muted">Đang tải…</p>
  return <Bang key={q.data.tuan} t={q.data} />
}

type GvDs = NonNullable<Tuan['ds']>[number]

function FormTang({ t, k, ds }: { t: Tuan; k: number; ds: GvDs[] }) {
  const [f, datF] = useState({ sid: '', len: 1, hs: 'tu' })
  const tang = useGhi<{ tuan: string; sid: string; k: number; len: number; hs: string }, { moi: number; txt: string }>('/ca/tang-ca')
  const si = k % 100, ngoai = ds.filter((g) => !g.sel.includes(k)), maxLen = Math.min(4, SLOTS.length - si)
  const sid = ngoai.some((g) => g.id === f.sid) ? f.sid : ''
  const len = f.len > maxLen ? 1 : f.len
  const kh = (n: number) => khoangGio(Array.from({ length: n }, (_, i) => SLOTS[si + i].h))
  const them = () => {
    const ten = ds.find((g) => g.id === sid)?.ten || ''
    tang.mutate({ tuan: t.tuan, sid, k, len, hs: f.hs }, {
      onSuccess: (r) => { toast(r.moi ? `Đã thêm ${ten} vào ${r.txt} (${hsTxt(f.hs)}).` : `${ten} đã có sẵn các giờ này.`); datF((x) => ({ ...x, sid: '' })) },
    })
  }
  return (
    <div className="tang"><h4>Thêm GV tăng ca</h4>
      <label className="lb" htmlFor="tc-n">Giáo viên</label>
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
      <button className="btn pri" id="tc-ok" style={{ marginTop: 10, width: '100%' }} disabled={!sid || tang.isPending} onClick={them}>Thêm vào lịch</button>
    </div>
  )
}

function Bang({ t }: { t: Tuan }) {
  const ds = t.ds!
  const hep = useHep()
  const [day, datDay] = useState(0)
  const [pick, datPick] = useState<number | null>(null)
  const [hoiChot, datHoiChot] = useState(false)
  const chot = useGhi<{ tuan: string }>('/ca/chot')
  const khoa = t.khoa
  const cols = hep ? [day] : [0, 1, 2, 3, 4, 5, 6]
  const tpl = { gridTemplateColumns: `62px repeat(${cols.length},minmax(0,1fr))` }
  const dem = (k: number) => ds.reduce((n, g) => n + (g.tt !== 'chua' && g.sel.includes(k) ? 1 : 0), 0)

  let thieuTong = 0
  for (let d = 0; d < 7; d++) SLOTS.forEach((s, si) => { if (dem(key(d, si)) < CA[s.ci].can) thieuTong++ })
  const daGui = ds.filter((g) => g.tt === 'gui').length
  const soYc = ds.filter((g) => g.yc).length
  const tenNgan = t.ten.replace(/\/\d{4}$/, '')

  const ai = pick === null ? null : (() => {
    const d = Math.floor(pick / 100), si = pick % 100, list = ds.filter((g) => g.tt !== 'chua' && g.sel.includes(pick)), ck = t.check?.[String(pick)]
    return (
      <section className="card panel"><h3>{THU[d]} {t.ngay[d]} · {lbl(SLOTS[si].h)}</h3>
        {list.length ? <ul className="who">{list.map((g) => <li key={g.id}><span className="ten-ava"><Ava ten={g.ten} px={20} />{g.ten}</span> <Pill t={g.tt} /></li>)}</ul> : <p className="muted" style={{ margin: 0 }}>Chưa ai đăng ký khung này.</p>}
        <p className="note">Cần {CA[SLOTS[si].ci].can} người (theo sheet gốc). Phụ trách check: {ck ? ck.n + (ck.muon ? ' (mượn giờ sau)' : '') : 'chưa có'}. Gồm cả lịch còn nháp.</p>
        {khoa && <FormTang key={pick} t={t} k={pick} ds={ds} />}
      </section>
    )
  })()

  return (
    <>
      <section className="card board" aria-label="Độ phủ cả đội">
        <div className="board-head"><h2>Độ phủ cả đội</h2>{khoa ? <Pill t="chot" /> : <span className="pill nhap">Đang nhận đăng ký</span>}
          <span className="muted">{khoa ? 'Đã chốt. Bấm một ô để xem ai trực hoặc thêm GV tăng ca.' : <>Hạn gửi {t.hanTxt} · <DemNguoc han={Date.parse(t.han)} />. Bấm một ô để xem ai trực.</>}</span></div>
        <div className="stats">
          <div className="stat"><b className="num">{daGui}/{ds.length}</b><span>GV đã gửi lịch</span></div>
          <div className={'stat ' + (thieuTong ? 'bad' : '')}><b className="num">{thieuTong}</b><span>giờ đang thiếu người</span></div>
          <div className={'stat ' + (soYc ? 'bad' : '')}><b className="num">{soYc}</b><span>yêu cầu đổi giờ chờ duyệt</span></div>
        </div>
        <div className="legend"><span><i style={{ background: 'var(--heat-0)' }} />Không ai</span><span><i style={{ background: 'var(--heat-1)' }} />Thiếu</span><span><i style={{ background: 'var(--heat-2)' }} />Đủ</span><span><i style={{ background: 'var(--heat-3)' }} />Dư</span></div>
        <div className="days" role="group" aria-label="Chọn ngày">{THU.map((tx, d) => {
          const thieu = SLOTS.reduce((n, s, si) => n + (dem(key(d, si)) < CA[s.ci].can ? 1 : 0), 0)
          return <button key={d} data-day={d} aria-pressed={d === day} className={thieu ? 'bad' : ''} onClick={() => datDay(d)}><b>{tx}</b><span>{t.ngay[d]} · {thieu ? `thiếu ${thieu} giờ` : 'đủ người'}</span></button>
        })}</div>
        <div className="grid" style={tpl}>
          <div />
          {cols.map((d) => <div key={'h' + d} className="gh">{THU[d]}<small className="num">{t.ngay[d]}</small></div>)}
          {CA.map((c, ci) => [
            <div key={'ca' + ci} className="ca" style={tpl}><div className="ca-lbl">{c.ten} <span className={'tag ' + (c.chieu ? 'c' : '')}>cần {c.can}</span></div>{cols.map((d) => <div key={d} />)}</div>,
            ...SLOTS.flatMap((s, si) => s.ci !== ci ? [] : [
              <div key={'sl' + si} className="sl num">{lbl(s.h)}</div>,
              ...cols.map((d) => {
                const k = key(d, si), n = dem(k), need = c.can, lv = n === 0 ? 0 : n < need ? 1 : n === need ? 2 : 3
                return <button key={k} className={`heat h${lv} num`} data-pick={k} aria-pressed={pick === k} aria-label={`${THU[d]} ${lbl(s.h)}: ${n} người, cần ${need}`} onClick={() => datPick(pick === k ? null : k)}>{n}/{need}</button>
              }),
            ]),
          ])}
        </div>
      </section>
      <aside>
        {ai}
        <section className="card panel"><h3>Giáo viên</h3>
          <div className="gv">{ds.map((g) => {
            const vu = Math.max(0, g.sel.length - 30), tt = khoa && g.tt !== 'chua' ? 'chot' : g.tt
            return <div key={g.id} className="gv-row"><span className="nm">{g.ten}{g.yc && <> <span className="fl v">xin đổi giờ</span></>}{vu > 0 && <> <span className="fl v">vượt 30h</span></>}</span><span className="num">{g.sel.length}h</span><Pill t={tt} /></div>
          })}</div>
          <div className="actions" style={{ marginTop: 12 }}><button className="btn pri" id="chot" disabled={khoa} onClick={() => datHoiChot(true)}>{khoa ? 'Đã chốt lịch tuần' : 'Chốt lịch tuần'}</button></div>
          {hoiChot && !khoa && (
            <div className="confirm" role="alert"><span>Chốt xong, GV không tự sửa thẳng lịch tuần này nữa. {ds.length - daGui ? `Vẫn còn ${ds.length - daGui} GV chưa gửi. ` : ''}Sau khi chốt, GV muốn đổi giờ thì gửi yêu cầu để quản lý duyệt. Chốt luôn?</span>
              <div className="actions">
                <button className="btn danger" id="chot-ok" disabled={chot.isPending} onClick={() => chot.mutate({ tuan: t.tuan }, { onSuccess: () => { datHoiChot(false); toast(`Đã chốt lịch tuần ${tenNgan}.`) } })}>Chốt lịch</button>
                <button className="btn" id="chot-no" onClick={() => datHoiChot(false)}>Để sau</button>
              </div>
            </div>
          )}
        </section>
        <section className="card panel"><h3>Luật đã chốt (27/11)</h3>
          <ol className="open">
            <li>Hạn gửi lịch: {t.hanTxt.replace(/ \d\d\/\d\d$/, '')} hằng tuần.</li>
            <li>Bỏ luật mỗi ca phải từ 2 giờ trở lên.</li>
            <li>Sau khi chốt: GV gửi yêu cầu đổi giờ, quản lý bấm Đồng ý hoặc Từ chối và đặt hệ số cho giờ đổi. Quản lý thêm được GV vào giờ thiếu (tăng ca).</li>
            <li>Ca Chiều x1.5 mọi ngày, cả T7 và CN; vượt 30h cộng 0.5. Áp dụng từ tuần 30/11.</li>
            <li>Mã quản lý: 6 số như GV.</li>
          </ol>
        </section>
      </aside>
    </>
  )
}
