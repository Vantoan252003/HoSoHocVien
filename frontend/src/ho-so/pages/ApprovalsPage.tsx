// Tab Chờ duyệt (quản lý): chép theo renderDuyet của bản gốc (demo/ho-so-hoc-vien-thu.html).
// Đề nghị xoá hồ sơ · Vừa duyệt (tin báo học viên) · Đề nghị cộng ngày · Xin bảo lưu quá 90 ngày · Đã bảo lưu quá 90 ngày.
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useApprovals, useWrite } from '../api'
import type { Approvals, EnrollmentSummary } from '../types'
import { bao } from '../../core/components/GocUi'
import { NutPK } from '../pancake'
import { Pill } from '../../core/components/Pill'
import { fmt, fmtS } from '../../core/lib/format'
import { Ava } from '../../core/shell/Ava'
import { HangChuyen } from '../features/ChuyenHoSo'

const BL_MAX = 90
const ten1 = (ai: string) => String(ai || '').split(' · ')[0]

// 15/12 thầy ("Quản lý bấm Duyệt. Sau đó ai nhắn học viên?" — "GV nhắn nhé"): duyệt bảo lưu xong không đưa câu cho quản lý chép nữa;
// khung Trợ lý của GV/CSKH hiện "Quản lý X đã duyệt đợt …" kèm câu báo học viên (đọc duyetBoi, duyetNgay).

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
        <button className="btn phu" onClick={huy}>Quay lại</button>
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
      {mo && <TuChoi placeholder="VD: chỉ duyệt 7 ngày, xin lại (người đề nghị thấy lý do này)" nut="Không duyệt đề nghị này" ghi=""
        dang={khong.isPending} gui={(ly) => khong.mutate(ly, { onSuccess: () => datMo(false) })} huy={() => datMo(false)} />}
    </div>
  )
}

type DuyetBL = { endNew: string; s: string; e: string; salutation: string | null }

function HangCho({ x, mo, datMo }: { x: Approvals['reservations'][number]; mo: boolean; datMo: (v: boolean) => void }) {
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
            datMo(false)
            bao(`Đã duyệt. Kết thúc khoá mới: ${r.endNew}. GV báo học viên.`)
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
  /** Hàng đang mở ô "Lý do không duyệt" (S.tuChoi): "b<id>" hoặc "x<id>" */
  const [tuChoi, datTuChoi] = useState<string | null>(null)
  if (!q.data) return <p className="meta">Đang tải…</p>
  const d = q.data
  const moi = (k: string) => (v: boolean) => datTuChoi(v ? k : null)
  return (
    <>
      {d.deletions.length > 0 && (
        <section className="nhom" style={{ marginTop: 0 }}>
          <h2>Đề nghị xoá hồ sơ <span className="n">{d.deletions.length}</span></h2>
          <p className="sub" title="Mã khoá sẽ được cấp lại cho hồ sơ mới.">Hồ sơ chỉ bị xoá sau khi duyệt.</p>
          <div className="list">{d.deletions.map((x) => <HangXoa key={x.id} x={x} />)}</div>
        </section>
      )}
      {!d.deletions.length && !d.requests.length && !d.reservations.length && !d.over.length && !d.chuyen.length && <p className="meta">Không có việc chờ duyệt.</p>}
      {d.chuyen.length > 0 && <section className="nhom" style={d.deletions.length ? undefined : { marginTop: 0 }}>
        <h2 title="Sales hoặc CSKH gửi. Duyệt xong khoá mới sang người học mới, mã khoá giữ nguyên.">Chuyển hồ sơ <span className="n">{d.chuyen.length}</span></h2>
        <div className="list">{d.chuyen.map((x) => <HangChuyen key={x.id} x={x} Ten={Ten} TuChoi={TuChoi} mo={tuChoi === 'c' + x.id} datMo={moi('c' + x.id)} />)}</div>
      </section>}
      {d.requests.length > 0 && <section className="nhom" style={d.deletions.length || d.chuyen.length ? undefined : { marginTop: 0 }}>
        <h2 title="Ngày cộng thêm chỉ áp dụng vào hồ sơ sau khi duyệt.">Đề nghị cộng ngày <span className="n">{d.requests.length}</span></h2>
        <div className="list">{d.requests.map((x) => <HangXin key={x.id} x={x} mo={tuChoi === 'x' + x.id} datMo={moi('x' + x.id)} />)}</div>
      </section>}
      {d.reservations.length > 0 && <section className="nhom">
        <h2 title={`GV hoặc CSKH xin cho học viên bảo lưu quá ${BL_MAX} ngày. Chưa duyệt thì chưa cộng ngày cho học viên.`}>Xin bảo lưu quá {BL_MAX} ngày <span className="n">{d.reservations.length}</span></h2>
        <div className="list">{d.reservations.map((x) => <HangCho key={x.id} x={x} mo={tuChoi === 'b' + x.id} datMo={moi('b' + x.id)} />)}</div>
      </section>}
      {d.over.length > 0 && <section className="nhom">
        <h2>Đã bảo lưu quá {BL_MAX} ngày <span className="n">{d.over.length}</span></h2>
        <div className="list">{d.over.map((o) => (
          <div key={o.enrollment.id} className="row">
            <Ten e={o.enrollment}>{o.enrollment.code} · {o.enrollment.goi}</Ten>
            <div className="viec"><b>{o.used}/{BL_MAX} ngày</b> · {o.count} đợt<div className="meta">{o.note || 'Chưa ghi lý do'}</div></div>
            <div><Pill tone={o.enrollment.tone}>{o.enrollment.status}</Pill></div>
          </div>
        ))}</div>
      </section>}
    </>
  )
}
