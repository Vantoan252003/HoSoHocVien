// Tab Chờ duyệt (quản lý): chép theo renderDuyet của bản gốc (demo/ho-so-hoc-vien-thu.html).
// Đề nghị xoá hồ sơ · Vừa duyệt (tin báo học viên) · Đề nghị cộng ngày · Xin bảo lưu quá 90 ngày · Đã bảo lưu quá 90 ngày.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApprovals, useWrite } from '../api'
import type { Approvals, EnrollmentSummary } from '../types'
import { bao } from '../../core/components/GocUi'
import { moPancakeChepTen, NutPK } from '../pancake'
import { Pill } from '../../core/components/Pill'
import { copyText, fmt, fmtS } from '../../core/lib/format'
import { Ava } from '../../core/shell/Ava'

const BL_MAX = 90
const ten1 = (ai: string) => String(ai || '').split(' · ')[0]

/** Đợt vừa duyệt, giữ lại khi đổi tab để quản lý chép tin báo học viên (S.duyetVua bản gốc) */
type Vua = { e: EnrollmentSummary; s: string; en: string; endNew: string; tin: string }
const nho = { vua: [] as Vua[] }

const tinBL = (xung: string | null, s: string, e: string, edMoi: string) =>
  `thầy bảo lưu cho mình từ ngày ${fmtS(s)} nha, ngày kết thúc của mình sẽ là ngày ${fmtS(e)} nè\nkhoá học của mình sẽ kéo dài tới ngày ${edMoi} nhé\n\nthầy hẹn gặp lại ${xung || 'em'} sau đợt bảo lưu nhé ^^`

/** Tên người làm có ava nhỏ phía trước (avaAi) */
const AvaAi = ({ ai, px = 15 }: { ai: string; px?: number }) => <span className="ten-ava"><Ava ten={ten1(ai)} px={px} />{ai}</span>

/** Cột tên học viên (nút mở trang học viên + nút Pancake + dòng phụ) */
function Ten({ e, children }: { e: EnrollmentSummary; children: React.ReactNode }) {
  const nav = useNavigate()
  return (
    <div>
      <button className="ten" onClick={() => nav(`/hoc-vien/${e.studentId}`)}>{e.fb}</button><NutPK e={e} />
      <div className="meta">{children}</div>
    </div>
  )
}

/** Ô "Lý do không duyệt" mở ngay dưới hàng */
function TuChoi({ placeholder, nut, ghi, dang, gui, huy }: { placeholder: string; nut: string; ghi: string; dang: boolean; gui: (ly: string) => void; huy: () => void }) {
  const [ly, datLy] = useState('')
  return (
    <div className="soan">
      <div className="fld" style={{ margin: '0 0 8px' }}><label htmlFor="tc-l">Lý do không duyệt</label>
        <input id="tc-l" autoFocus value={ly} placeholder={placeholder} onChange={(x) => datLy(x.currentTarget.value)} /></div>
      <div className="soan-n">
        <button className="btn" id="tcOk" disabled={!ly.trim() || dang} onClick={() => gui(ly.trim())}>{nut}</button>
        <button className="btn phu" onClick={huy}>Huỷ</button>
        <span className="meta">{ghi}</span>
      </div>
    </div>
  )
}

function HangXoa({ x }: { x: Approvals['deletions'][number] }) {
  const e = x.enrollment
  const duyet = useWrite<void, { releasedCode: string }>(() => ({ path: `/deletion-requests/${x.id}/approve` }),
    { ok: (r) => `Đã xoá hồ sơ ${e.code}. Mã ${r.releasedCode} sẽ được cấp lại cho hồ sơ mới.` })
  const khong = useWrite<void>(() => ({ path: `/deletion-requests/${x.id}/reject` }), { ok: 'Đã không duyệt. Hồ sơ được giữ nguyên.' })
  return (
    <div className="row">
      <Ten e={e}>{e.code} · {e.goi} · {x.regLabel.toLowerCase()} · <AvaAi ai={ten1(x.by)} /> đề nghị {fmtS(x.on)}</Ten>
      <div className="viec">
        <b>Xoá hồ sơ {e.code}</b>
        <div className="meta">Lý do: {x.reason}</div>
        <div className="meta">{x.range}</div>
        <div className="meta">Nếu mã đã có trong ghi chú Pancake, cần xoá dòng đó trên Pancake.</div>
        {x.warnings.map((t, i) => <div key={i} className="meta" style={{ color: 'var(--danger-fg)' }}>{t}</div>)}
      </div>
      <div className="nut2">
        <button className="btn" disabled={duyet.isPending} onClick={() => duyet.mutate()}>Duyệt xoá</button>
        <button className="btn phu" disabled={khong.isPending} onClick={() => khong.mutate()}>Không duyệt</button>
      </div>
    </div>
  )
}

function HangVua({ x, an, doi }: { x: Vua; an: () => void; doi: () => void }) {
  return (
    <div className="row">
      <Ten e={x.e}>{x.e.code} · {fmtS(x.s)}–{fmtS(x.en)}</Ten>
      <div className="viec">Đã duyệt · kết thúc khoá mới <b>{x.endNew}</b></div>
      <div><button className="lk" onClick={an}>Ẩn</button></div>
      <div className="soan">
        <textarea rows={4} value={x.tin} onChange={(v) => { x.tin = v.currentTarget.value; doi() }} />
        <div className="soan-n">
          <button className="btn" onClick={() => copyText(x.tin).then((ok) => bao(ok ? 'Đã chép tin.' : 'Không chép được, hãy bôi đen rồi chép tay.'))}>Chép tin</button>
          {x.e.pancake && <button className="btn phu" onClick={() => moPancakeChepTen(x.e)}>Mở Pancake, chép tên</button>}
        </div>
      </div>
    </div>
  )
}

function HangXin({ x, mo, datMo }: { x: Approvals['requests'][number]; mo: boolean; datMo: (v: boolean) => void }) {
  const e = x.enrollment
  const duyet = useWrite<void, { endNew: string }>(() => ({ path: `/requests/${x.id}/approve` }), { ok: (r) => `Đã duyệt. Kết thúc khoá mới: ${r.endNew}.` })
  const khong = useWrite<string>((ly) => ({ path: `/requests/${x.id}/reject`, body: { reason: ly } }), { ok: 'Đã ghi lý do. Không cộng ngày.' })
  return (
    <div className="row">
      <Ten e={e}>{e.code} · {e.goi} · <AvaAi ai={ten1(x.by)} /> đề nghị {fmtS(x.on)}{x.edited ? `, sửa ${fmtS(x.edited)}` : ''}</Ten>
      <div className="viec">
        <b>+{x.days} ngày</b> {x.kind.toLowerCase()}
        <div className="meta">Lý do: {x.reason}</div>
        <div className="meta">Kết thúc khoá {fmt(x.endOld)} → <b>{fmt(x.endNew)}</b></div>
      </div>
      <div className="nut2">
        <button className="btn" disabled={duyet.isPending} onClick={() => duyet.mutate()}>Duyệt</button>
        <button className="btn phu" onClick={() => datMo(true)}>Không duyệt</button>
      </div>
      {mo && <TuChoi placeholder="VD: chỉ duyệt 7 ngày, xin lại" nut="Không duyệt đề nghị này" ghi="Người đề nghị sẽ thấy lý do trong hồ sơ."
        dang={khong.isPending} gui={(ly) => khong.mutate(ly, { onSuccess: () => datMo(false) })} huy={() => datMo(false)} />}
    </div>
  )
}

type DuyetBL = { endNew: string; s: string; e: string; salutation: string | null }

function HangCho({ x, mo, datMo, vua }: { x: Approvals['reservations'][number]; mo: boolean; datMo: (v: boolean) => void; vua: (v: Vua) => void }) {
  const e = x.enrollment
  const duyet = useWrite<void, DuyetBL>(() => ({ path: `/reservations/${x.id}/approve` }))
  const khong = useWrite<string>((ly) => ({ path: `/reservations/${x.id}/reject`, body: { reason: ly } }), { ok: 'Đã ghi lý do. Đợt này đã bỏ khỏi hồ sơ.' })
  return (
    <div className="row">
      <Ten e={e}>{e.code} · {e.goi}{x.by && <> · <AvaAi ai={x.by} /> gửi {fmtS(x.on)}</>}</Ten>
      <div className="viec">
        Đợt {x.index}: <b>{fmtS(x.s)}–{fmtS(x.e)}</b> ({x.days} ngày)
        <div className="meta">Tổng bảo lưu {x.used} → <b>{x.after}/{BL_MAX}</b> · kết thúc khoá {fmt(x.endOld)} → {fmt(x.endNew)}</div>
        <div className="meta">Lý do: {x.reason || '—'}</div>
      </div>
      <div className="nut2">
        <button className="btn" disabled={duyet.isPending} onClick={() => duyet.mutate(undefined, {
          onSuccess: (r) => {
            vua({ e, s: r.s, en: r.e, endNew: r.endNew, tin: tinBL(r.salutation, r.s, r.e, r.endNew) })
            datMo(false)
            bao(`Đã duyệt. Kết thúc khoá mới: ${r.endNew}.`)
          },
        })}>Duyệt</button>
        <button className="btn phu" onClick={() => datMo(true)}>Không duyệt</button>
      </div>
      {mo && <TuChoi placeholder="VD: chỉ duyệt thêm 10 ngày, GV nhập lại" nut="Không duyệt đợt này" ghi="Đợt này sẽ bị bỏ khỏi hồ sơ, có ghi lại lý do."
        dang={khong.isPending} gui={(ly) => khong.mutate(ly, { onSuccess: () => datMo(false) })} huy={() => datMo(false)} />}
    </div>
  )
}

export function ApprovalsPage() {
  const q = useApprovals()
  const [, ve] = useState(0)
  const doi = () => ve((n) => n + 1)
  /** Hàng đang mở ô "Lý do không duyệt" (S.tuChoi): "b<id>" hoặc "x<id>" */
  const [tuChoi, datTuChoi] = useState<string | null>(null)
  if (!q.data) return <p className="meta">Đang tải…</p>
  const d = q.data
  const vua = nho.vua
  const moi = (k: string) => (v: boolean) => datTuChoi(v ? k : null)
  return (
    <>
      {d.deletions.length > 0 && (
        <section className="nhom" style={{ marginTop: 0 }}>
          <h2>Đề nghị xoá hồ sơ <span className="n">{d.deletions.length}</span></h2>
          <p className="sub">Hồ sơ chỉ bị xoá sau khi duyệt. Mã khoá sẽ được cấp lại cho hồ sơ mới.</p>
          <div className="list">{d.deletions.map((x) => <HangXoa key={x.id} x={x} />)}</div>
        </section>
      )}
      {vua.length > 0 && (
        <section className="nhom vua" style={{ marginTop: 0 }}>
          <h2>Vừa duyệt <span className="n">{vua.length}</span></h2>
          <div className="list">{vua.map((x, j) => <HangVua key={x.e.id + x.s} x={x} doi={doi} an={() => { vua.splice(j, 1); doi() }} />)}</div>
        </section>
      )}
      <section className="nhom" style={vua.length ? undefined : { marginTop: 0 }}>
        <h2>Đề nghị cộng ngày <span className="n">{d.requests.length}</span></h2>
        <p className="sub">Ngày cộng thêm chỉ áp dụng vào hồ sơ sau khi duyệt.</p>
        <div className="list">{d.requests.length
          ? d.requests.map((x) => <HangXin key={x.id} x={x} mo={tuChoi === 'x' + x.id} datMo={moi('x' + x.id)} />)
          : <div className="trong-list">Không có đề nghị nào.</div>}</div>
      </section>
      <section className="nhom">
        <h2>Xin bảo lưu quá {BL_MAX} ngày <span className="n">{d.reservations.length}</span></h2>
        <p className="sub">GV hoặc CSKH xin cho học viên bảo lưu quá {BL_MAX} ngày. Chưa duyệt thì chưa cộng ngày cho học viên.</p>
        <div className="list">{d.reservations.length
          ? d.reservations.map((x) => <HangCho key={x.id} x={x} mo={tuChoi === 'b' + x.id} datMo={moi('b' + x.id)} vua={(v) => { vua.unshift(v); doi() }} />)
          : <div className="trong-list">Không có đợt nào chờ duyệt. Bảo lưu quá 90 ngày thì đợt đó hiện ở đây.</div>}</div>
      </section>
      <section className="nhom">
        <h2>Đã bảo lưu quá {BL_MAX} ngày <span className="n">{d.over.length}</span></h2>
        <div className="list">{d.over.length ? d.over.map((o) => (
          <div key={o.enrollment.id} className="row">
            <Ten e={o.enrollment}>{o.enrollment.code} · {o.enrollment.goi}</Ten>
            <div className="viec"><b>{o.used}/{BL_MAX} ngày</b> · {o.count} đợt<div className="meta">{o.note || 'Chưa ghi lý do'}</div></div>
            <div><Pill tone={o.enrollment.tone}>{o.enrollment.status}</Pill></div>
          </div>
        )) : <div className="trong-list">Chưa có ai.</div>}</div>
      </section>
    </>
  )
}
