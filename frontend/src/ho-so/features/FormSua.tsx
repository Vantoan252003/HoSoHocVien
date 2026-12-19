// Các form sửa nằm ngay trong trang học viên, chép theo bản gốc: formHS, formThem, formGm, formSua.
// Máy chủ kiểm tra trước (check-…) và báo lỗi bằng đúng câu của bản gốc; form chỉ vẽ và gửi.
import { useDebouncedValue } from '@mantine/hooks'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePreview, useWrite, useMeta } from '../api'
import { warnText, type EnrollmentDetail, type ExtraRequest, type PersonDetail, type ReservationView, type Warning } from '../types'
import { OngNgay, OSoNgay } from '../../core/components/OngNgay'
import { fmt, fmtS, hienSDT } from '../../core/lib/format'
import { congNgay, hienNgay, thuHaiToi, tuIso } from '../../core/lib/ngay'
import { LOAI_THEM } from '../messages'
import { useSession } from '../../core/session'

const ten1 = (ai: string) => String(ai).split(' · ')[0]

const Loi = ({ children, sat = '-6px 0 10px' }: { children: React.ReactNode; sat?: string }) => <div className="err" style={{ margin: sat }}>{children}</div>
const Canh = ({ ds }: { ds: Warning[] }) => <>{ds.map((w, i) => <div key={i} className="canh">{warnText(w)}</div>)}</>

// ------------------------------------------------------------------ Sửa hồ sơ (formHS)
interface EditOut { error: string | null; changes: string[]; warnings: Warning[]; endOldText?: string; endNewText?: string; noChange?: boolean }

export function FormHoSo({ h, dong, doiGmail }: { h: EnrollmentDetail; dong: () => void; doiGmail: () => void }) {
  const meta = useMeta()
  const gv = useSession().role === 'gv'
  const nav = useNavigate()
  const homNay = meta?.today || ''
  const [f, datF] = useState({ fb: h.fb, phone: h.phone, fullName: h.fullName, studyPath: h.studyPath, course: h.course || '', rd: h.rd || '', sd: h.sd || '', note: '' })
  const doi = (x: Partial<typeof f>) => datF((cu) => ({ ...cu, ...x }))
  const [df] = useDebouncedValue(f, 200)
  const gui = { ...df, course: df.course || null, rd: df.rd || null, sd: df.sd || null }
  const k = usePreview<EditOut>(['edit', h.id], `/enrollments/${h.id}/check-edit`, gui).data
  const doiKet = k && k.endOldText !== k.endNewText && k.endNewText && k.endNewText !== '—'
  const luu = useWrite<void, { studentId?: number }>(
    () => ({ path: `/enrollments/${h.id}`, method: 'PATCH', body: { ...f, course: f.course || null, rd: f.rd || null, sd: f.sd || null } }),
    { ok: 'Đã lưu hồ sơ.' + (doiKet ? ` Kết thúc khoá: ${k!.endNewText}.` : '') },
  )
  const [xx, datXx] = useState<string | null>(null)
  const xinXoa = useWrite<void>(() => ({ path: `/enrollments/${h.id}/deletion-request`, body: { reason: (xx || '').trim() } }),
    { ok: 'Đã gửi đề nghị xoá. Hồ sơ sẽ bị xoá sau khi quản lý duyệt.' })
  const khoa = meta?.courses || []
  const dsKhoa = !f.course || khoa.includes(f.course) ? khoa : [f.course, ...khoa]

  return (
    <div className="soan" style={{ marginTop: 8 }}>
      <b>Sửa hồ sơ {h.code}</b> <span className="meta">· gói {h.goi}</span>
      <div className="two fld" style={{ marginTop: 8 }}>
        <div><label htmlFor="hs-fb">Tên Facebook</label><input id="hs-fb" autoFocus={!!h.sd} value={f.fb} onChange={(e) => doi({ fb: e.currentTarget.value })} /></div>
        <div><label>Gmail</label><div className="gm-cu">{h.gmail || '—'} <button className="lk" onClick={doiGmail}>Đổi Gmail</button></div></div>
      </div>
      <div className="fld">
        <label htmlFor="hs-sdt">Số điện thoại</label>
        <input id="hs-sdt" value={f.phone} inputMode="tel" autoComplete="off" onChange={(e) => doi({ phone: e.currentTarget.value })} />
        {(h.phonesSales.length > 0 || h.phonesPancake.length > 0) && (
          <small>{[h.phonesSales.length && 'Sheet Sales: ' + h.phonesSales.map(hienSDT).join(' · '), h.phonesPancake.length && 'Pancake tự nhận ra: ' + h.phonesPancake.map(hienSDT).join(' · ')].filter(Boolean).join('. ')}.</small>
        )}
      </div>
      <div className="two fld">
        <div><label htmlFor="hs-ten">Họ &amp; Tên đầy đủ</label><input id="hs-ten" value={f.fullName} onChange={(e) => doi({ fullName: e.currentTarget.value })} /></div>
        <div>
          <label htmlFor="hs-lt">Lộ trình cá nhân</label>
          <select id="hs-lt" value={f.studyPath} onChange={(e) => doi({ studyPath: e.currentTarget.value })}>
            <option value="">— Chưa chọn —</option>
            {(meta?.studyPaths || []).map((x) => <option key={x}>{x}</option>)}
          </select>
        </div>
      </div>
      <div className="fld">
        <label htmlFor="hs-kh">Khoá học</label>
        <select id="hs-kh" value={f.course} onChange={(e) => doi({ course: e.currentTarget.value })}>
          {!f.course && <option value="">—</option>}
          {dsKhoa.map((x) => <option key={x}>{x}</option>)}
        </select>
      </div>
      <div className="two fld">
        <div><label htmlFor="hs-rd">Ngày đăng ký</label><OngNgay id="hs-rd" value={f.rd} onChange={(v) => doi({ rd: v })} /></div>
        <div>
          <label htmlFor="hs-sd">Ngày bắt đầu học</label>
          {/* 19/12 thầy "GV ko có quyền"; BÍ THƯ chốt sau Uỷ ban lượt 34: GV không điền, không xoá, không đổi ngày bắt đầu, chỉ xem */}
          {gv ? <>
            <input id="hs-sd" readOnly value={h.sd ? fmt(h.sd) : 'Chưa kích hoạt'} />
            <small>GV không đổi được ngày bắt đầu. Báo CSKH, Sales hoặc Quản lý.</small>
          </> : <>
            <OngNgay id="hs-sd" value={f.sd} onChange={(v) => doi({ sd: v })}
              nhanh={homNay ? [['Ngày mai', congNgay(homNay, 1)], ['Hôm nay', homNay], ['Thứ Hai tới', thuHaiToi(homNay)]] : []} />
            <small>Để trống nếu chưa hẹn.</small>
          </>}
        </div>
      </div>
      <div className="fld">
        <label htmlFor="hs-gc" title="Không bắt buộc">Ghi chú</label>
        <input id="hs-gc" value={f.note} placeholder="VD: học viên hẹn lại ngày học" onChange={(e) => doi({ note: e.currentTarget.value })} />
      </div>
      {k && (k.error ? (!k.noChange && <Loi>{k.error}</Loi>) : (
        <>
          <Canh ds={k.warnings} />
          <div className="tinh">
            {k.changes.map((x, i) => <span key={i}>{i > 0 && <br />}{x}</span>)}
            {doiKet && <><br />Kết thúc khoá: {k.endOldText} → <b>{k.endNewText}</b></>}
          </div>
        </>
      ))}
      <div className="soan-n">
        <button className="btn" disabled={!k || !!k.error || luu.isPending}
          onClick={() => luu.mutate(undefined, { onSuccess: (r) => { dong(); if (r.studentId && r.studentId !== h.studentId) nav(`/hoc-vien/${r.studentId}`, { replace: true }) } })}>Lưu</button>
        <button className="btn phu" onClick={dong}>Huỷ</button>
        {!h.deletion && xx === null && <button className="lk" style={{ marginLeft: 'auto', color: 'var(--danger-fg)' }} onClick={() => datXx('')}>Xoá hồ sơ</button>}
      </div>
      {xx !== null && (
        <div className="soan" style={{ marginTop: 10 }}>
          <div className="fld" style={{ margin: '0 0 8px' }}>
            <label htmlFor="xx-l">Lý do xoá hồ sơ {h.code}</label>
            <input id="xx-l" autoFocus value={xx} placeholder="VD: tạo nhầm, trùng hồ sơ" onChange={(e) => datXx(e.currentTarget.value)} />
          </div>
          <div className="soan-n">
            <button className="btn" disabled={!xx.trim() || xinXoa.isPending} onClick={() => xinXoa.mutate(undefined, { onSuccess: dong })} title={`Áp dụng sau khi quản lý duyệt. Mã ${h.code} sẽ được cấp lại cho hồ sơ mới.`}>Gửi đề nghị xoá</button>
            <button className="btn phu" onClick={() => datXx(null)}>Huỷ</button>
          </div>
        </div>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ Hết hạn kích hoạt (18/12)
/** Khoá vừa mở lại → giờ hết Hoàn tác (ms); để ngoài component cho khỏi mất khi trang vẽ lại */
const VUA_MO: Record<number, number> = {}
const GIU_HOAN_TAC = 10

/** 18/12 thầy: khoá quá hạn kích hoạt thì không ai kích hoạt được; chỉ Quản lý mở lại, bắt buộc lý do.
 *  BÍ THƯ 18/12: ghi thật vào CSDL ⇒ nút đỏ, thêm một bước xác nhận, và 10 giây Hoàn tác. */
export function MoLaiKichHoat({ h }: { h: EnrollmentDetail }) {
  const { role } = useSession()
  const [ly, datLy] = useState<string | null>(null)
  const [hoi, datHoi] = useState(false)
  const [, datNhip] = useState(0)
  const con = VUA_MO[h.id] ? Math.ceil((VUA_MO[h.id] - Date.now()) / 1000) : 0
  useEffect(() => {
    if (con <= 0) return
    const x = setTimeout(() => datNhip((n) => n + 1), 1000)
    return () => clearTimeout(x)
  })
  const moLai = useWrite<void>(() => ({ path: `/enrollments/${h.id}/mo-kich-hoat`, body: { reason: (ly || '').trim() } }),
    { ok: `Đã mở lại kích hoạt khoá ${h.code}.` })
  const hoanTac = useWrite<void>(() => ({ path: `/enrollments/${h.id}/mo-kich-hoat/hoan-tac` }), { ok: `Đã hoàn tác. Khoá ${h.code} vẫn hết hạn kích hoạt.` })
  if (h.reopened) {
    return (
      <div className="meta">
        {ten1(h.reopened.by)} đã mở lại kích hoạt {fmtS(h.reopened.on)} · Lý do: {h.reopened.reason}
        {con > 0 && <> <button className="btn phu sm" disabled={hoanTac.isPending} onClick={() => hoanTac.mutate(undefined, { onSuccess: () => { delete VUA_MO[h.id] } })}>Hoàn tác ({con})</button></>}
      </div>
    )
  }
  if (!h.activationExpired) return null
  if (con > 0) return <div className="meta">Đang mở lại kích hoạt…</div>  // chờ tải lại hồ sơ sau khi mở
  const quayLai = () => { datHoi(false); datLy(null) }
  return (
    <>
      <div className="meta" style={{ color: 'var(--danger-fg)' }}>
        Hết hạn kích hoạt ngày {fmt(h.activateBy)}. Không kích hoạt được nữa{role === 'ql' ? '.' : ', cần Quản lý mở lại.'}
        {role === 'ql' && ly === null && <> <button className="lk" onClick={() => datLy('')}>Mở lại kích hoạt</button></>}
      </div>
      {role === 'ql' && ly !== null && (
        <div className="soan" style={{ marginTop: 8 }}>
          <div className="fld" style={{ margin: '0 0 8px' }}>
            <label htmlFor={'ml-' + h.id}>Lý do mở lại kích hoạt {h.code}</label>
            <input id={'ml-' + h.id} autoFocus value={ly} disabled={hoi} placeholder="VD: học viên ốm dài ngày, có giấy" onChange={(e) => datLy(e.currentTarget.value)} />
          </div>
          {hoi && <div className="canh" style={{ margin: '0 0 8px' }}>Mở lại thì khoá {h.code} không còn hạn kích hoạt, ai cũng kích hoạt được.</div>}
          <div className="soan-n">
            {hoi
              ? <button className="btn danger" disabled={moLai.isPending}
                  onClick={() => moLai.mutate(undefined, { onSuccess: () => { VUA_MO[h.id] = Date.now() + GIU_HOAN_TAC * 1000; quayLai() } })}>Xác nhận mở lại</button>
              : <button className="btn danger" disabled={ly.trim().length < 3} onClick={() => datHoi(true)}>Mở lại</button>}
            <button className="btn phu" onClick={quayLai}>Quay lại</button>
          </div>
        </div>
      )}
    </>
  )
}

// ------------------------------------------------------------------ Cộng ngày học (formThem)
/** Các đề nghị đang chờ duyệt của mã này, để không đề nghị trùng (canhXin bản gốc) */
function CanhXin({ cho, xn, datXn, suaXin }: { cho: ExtraRequest[]; xn: boolean; datXn: (v: boolean) => void; suaXin: (x: ExtraRequest) => void }) {
  const { role } = useSession()
  if (!cho.length) return null
  const dong = (x: ExtraRequest) => <><b>{x.kind} +{x.days} ngày</b> <span>({x.reason}, {fmtS(x.on)})</span></>
  const hop = (chu: string) => <label className="check"><input type="checkbox" checked={xn} onChange={(e) => datXn(e.currentTarget.checked)} /> {chu}</label>
  if (role === 'ql') {
    return (
      <div className="canh" style={{ margin: '8px 0 0' }}>
        Mã này đang có {cho.length} đề nghị chờ duyệt:
        <ul>{cho.map((x) => <li key={x.id}>{ten1(x.by)}: {dong(x)}</li>)}</ul>
        Duyệt ở tab Chờ duyệt để không cộng trùng.
        {hop('Lần cộng này khác, không trùng đề nghị đang chờ duyệt')}
      </div>
    )
  }
  const toi = cho.filter((x) => x.mine), khac = cho.filter((x) => !x.mine)
  const xnMoi = hop('Đây là đề nghị mới, không trùng đề nghị đang chờ duyệt')
  return (
    <>
      {toi.length > 0 && (
        <div className="canh" style={{ margin: '8px 0 0' }}>
          Đã gửi {toi.length > 1 ? toi.length + ' đề nghị' : 'đề nghị'} cho mã này, đang chờ quản lý duyệt:
          <ul>{toi.map((x) => <li key={x.id}>{dong(x)}<button className="lk" onClick={() => suaXin(x)}>Sửa đề nghị này</button></li>)}</ul>
          Nếu chỉ cần đổi số ngày hoặc lý do, hãy sửa đề nghị cũ thay vì gửi thêm.{xnMoi}
        </div>
      )}
      {khac.length > 0 && (
        <div className="canh" style={{ margin: '8px 0 0' }}>
          Mã này đang có đề nghị chờ duyệt của người khác:
          <ul>{khac.map((x) => <li key={x.id}>{ten1(x.by)}: {dong(x)}</li>)}</ul>
          Kiểm tra để không đề nghị trùng.{!toi.length && xnMoi}
        </div>
      )}
    </>
  )
}

export function FormCongNgay({ h, sua, dong, suaXin }: { h: EnrollmentDetail; sua?: ExtraRequest; dong: () => void; suaXin: (x: ExtraRequest) => void }) {
  const { role } = useSession()
  const meta = useMeta()
  const homNay = meta?.today || ''
  const xin = role !== 'ql'
  const [f, datF] = useState({ loai: sua?.kind || 'Tặng thêm', ngay: sua ? String(sua.days) : '', lydo: sua?.reason || '', xn: false })
  const doi = (x: Partial<typeof f>) => datF((cu) => ({ ...cu, ...x }))
  const cho = h.requests.filter((x) => x.status === 'pending')
  const n = +f.ngay
  const okN = Number.isInteger(n) && n >= 1 && n <= 365
  const e1 = okN && h.end ? congNgay(h.end, n) : null
  const gui = useWrite<void, { request?: boolean }>(
    () => sua
      ? { path: `/requests/${sua.id}`, method: 'PATCH', body: { kind: f.loai, days: n, reason: f.lydo.trim() } }
      : { path: `/enrollments/${h.id}/extra-days`, body: { kind: f.loai, days: n, reason: f.lydo.trim(), confirmNoDuplicate: f.xn } },
    { ok: () => sua ? 'Đã lưu đề nghị. Vẫn chờ quản lý duyệt.' : xin ? 'Đã gửi đề nghị. Ngày cộng thêm áp dụng sau khi quản lý duyệt.' : `Đã cộng ${n} ngày. Kết thúc khoá mới: ${hienNgay(e1)}.` },
  )
  const chan = !okN || !f.lydo.trim() || (!sua && cho.length > 0 && !f.xn) || gui.isPending

  return (
    <div className="soan" style={{ marginTop: 8 }}>
      <b>{sua ? 'Sửa đề nghị cộng ngày' : 'Cộng ngày học'} cho {h.code}</b>
      {!sua && <CanhXin cho={cho} xn={f.xn} datXn={(v) => doi({ xn: v })} suaXin={suaXin} />}
      <div className="fld" style={{ margin: '8px 0' }}>
        <span className="lbl">Loại</span>
        <div className="seg sm" style={{ flexWrap: 'wrap' }}>
          {Object.keys(LOAI_THEM).map((x) => <button key={x} className={f.loai === x ? 'on' : ''} onClick={() => doi({ loai: x })}>{x}</button>)}
        </div>
      </div>
      <div className="two fld">
        <div><label htmlFor="th-n">Số ngày</label><input type="number" min={1} max={365} id="th-n" autoFocus value={f.ngay} onChange={(e) => doi({ ngay: e.currentTarget.value })} /></div>
        <div><label htmlFor="th-l">Lý do</label><input id="th-l" value={f.lydo} placeholder={LOAI_THEM[f.loai]} onChange={(e) => doi({ lydo: e.currentTarget.value })} /></div>
      </div>
      {f.ngay !== '' && !okN ? <Loi>Số ngày từ 1 đến 365.</Loi> : e1 && (
        <div className="tinh">
          {xin ? 'Sau khi duyệt, kết thúc khoá' : 'Kết thúc khoá'}: {fmt(h.end)} → <b>{hienNgay(e1)}</b>
          {h.end! < homNay && <><br /><span className="meta">Khoá đã hết hạn ngày {fmt(h.end)}.{e1 >= homNay ? ` Cộng xong học viên học tiếp tới ${hienNgay(e1)}.` : ''}</span></>}
        </div>
      )}
      <div className="soan-n">
        <button className="btn" disabled={chan} title={xin && !sua ? 'Đề nghị được gửi đến quản lý. Số ngày cộng thêm chỉ tính vào hồ sơ và ngày kết thúc khoá sau khi quản lý duyệt.' : undefined} onClick={() => gui.mutate(undefined, { onSuccess: dong })}>{sua ? 'Lưu đề nghị' : xin ? 'Gửi đề nghị' : 'Cộng ngày'}</button>
        <button className="btn phu" onClick={dong}>Huỷ</button>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ Đổi Gmail (formGm)
interface GmailOut { error: string | null; warnings: Warning[]; targets: string[]; grant: boolean; mergeInto: number | null; currentStatus?: string }

export function FormDoiGmail({ d, c, dong, daDoi }: { d: PersonDetail; c: EnrollmentDetail; dong: () => void; daDoi?: (cu: string, moi: string) => void }) {
  const homNay = useMeta()?.today || ''
  const nav = useNavigate()
  const [f, datF] = useState({ new: '', reason: '' })
  const [df] = useDebouncedValue(f, 200)
  const k = usePreview<GmailOut>(['gmail', c.id], `/enrollments/${c.id}/check-gmail`, df, !!df.new.trim()).data
  const kq = f.new.trim() ? k : undefined
  const ls = d.gmailChanges
  const gan = ls.filter((x) => (tuIso(homNay) as number) - (tuIso(x.on) as number) <= 90)
  const luu = useWrite<void, { count: number; studentId?: number }>(() => ({ path: `/enrollments/${c.id}/gmail`, body: { new: f.new.trim(), reason: f.reason.trim() } }),
    { ok: (r) => `Đã đổi Gmail cho ${r.count} khoá. Chưa nối Drive: cấp, gỡ quyền video bằng tay.` })
  const tt = (kq?.currentStatus || c.status).toLowerCase()

  return (
    <div className="soan" style={{ margin: '12px 0' }}>
      <b>Đổi Gmail</b> <span className="meta">· {c.code}</span>
      {gan.length > 0 && <div className="canh" style={{ marginTop: 8 }}>Học viên này đã đổi Gmail {gan.length} lần trong 90 ngày (gần nhất {fmtS(gan[0].on)}).</div>}
      <div className="two fld" style={{ marginTop: 8 }}>
        <div><label>Gmail đang dùng</label><div className="gm-cu">{c.gmail || '—'}</div></div>
        <div><label htmlFor="gm-moi">Gmail mới</label><input id="gm-moi" autoFocus value={f.new} autoComplete="off" placeholder="ten@gmail.com" onChange={(e) => datF({ ...f, new: e.currentTarget.value })} /></div>
      </div>
      <div className="fld"><label htmlFor="gm-ly">Lý do</label><input id="gm-ly" value={f.reason} placeholder="VD: học viên báo mất Gmail cũ" onChange={(e) => datF({ ...f, reason: e.currentTarget.value })} /></div>
      {kq && (kq.error ? <Loi>{kq.error}</Loi> : kq.error === null && (
        <>
          <Canh ds={kq.warnings} />
          <div className="tinh">
            Bấm đổi thì:<br />1. Sửa Gmail trên {kq.targets.join(', ')}.<br />
            {kq.grant
              ? <>2. Cần cấp quyền xem video cho Gmail mới, gỡ quyền Gmail cũ ở mọi bản khoá học. Chưa nối Drive nên làm tay.</>
              : <>2. Cần gỡ quyền Gmail cũ ở mọi bản khoá học (làm tay, chưa nối Drive). Khoá đang {tt} nên chưa cấp cho Gmail mới; học viên học lại thì ngăn Video báo cấp.</>}
          </div>
        </>
      ))}
      <div className="soan-n">
        <button className="btn" disabled={!kq || kq.error !== null || luu.isPending}
          onClick={() => luu.mutate(undefined, { onSuccess: (r) => { dong(); daDoi?.((c.gmail || '').trim(), f.new.trim()); if (r.studentId && r.studentId !== c.studentId) nav(`/hoc-vien/${r.studentId}`, { replace: true }) } })}>Đổi Gmail</button>
        <button className="btn phu" onClick={dong}>Huỷ</button>
      </div>
      {ls.length > 0 && (
        <details className="go-bo">
          <summary>Các lần đổi trước · {ls.length}</summary>
          <ul className="gc">{ls.map((x, i) => <li key={i}><span className="meta">{fmt(x.on)} · {x.by} · {x.code}</span>{x.old || '—'} → {x.new} ({x.reason})</li>)}</ul>
        </details>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ Sửa đợt bảo lưu (formSua)
interface ResEditOut { error: string | null; days?: number; oldDays?: number; total?: number; endOldText?: string; endNewText?: string }

/** san: điền sẵn khi mở từ khung "Đang bảo lưu mà đã gửi bài" (gbcat bản gốc) */
export function FormSuaDot({ h, r, dong, san }: { h: EnrollmentDetail; r: ReservationView; dong: () => void; san?: { e: string; lydo: string } }) {
  const [f, datF] = useState(() => {
    const e = san?.e || r.e
    return { s: r.s, e, n: String((tuIso(e) ?? 0) - (tuIso(r.s) ?? 0)), lydo: san?.lydo || '', go: '' as '' | 'n' | 'e' }
  })
  // Ô "Số ngày" ăn khớp với "Từ ngày" / "Đến ngày" như dongBo bản gốc (GV hay gõ kiểu ngày bắt đầu + 30)
  const doi = (k: 's' | 'e' | 'n', v: string) => datF((o) => {
    const x = { ...o, [k]: v }
    const s = tuIso(x.s), e = tuIso(x.e), n = +x.n, okN = Number.isInteger(n) && n >= 1 && n <= 3650 && x.n !== ''
    if (k !== 's') x.go = k
    if (k === 'n') { if (s != null && okN) x.e = congNgay(x.s, n) }
    else if (k === 's' && okN && s != null && (e == null || x.go === 'n')) x.e = congNgay(x.s, n)
    else if (s != null && e != null && e > s) x.n = String(e - s)
    return x
  })
  const [df] = useDebouncedValue({ s: f.s || null, e: f.e || null }, 150)
  const k = usePreview<ResEditOut>(['res-edit', r.id], `/reservations/${r.id}/check-edit`, df).data
  const luu = useWrite<void, { endNew?: string }>(() => ({ path: `/reservations/${r.id}`, method: 'PATCH', body: { s: f.s, e: f.e, reason: f.lydo.trim() } }),
    { ok: (x) => `Đã sửa đợt bảo lưu. Kết thúc khoá mới: ${x.endNew}.` })

  return (
    <div className="soan" id="formSua">
      <b>Sửa đợt {r.index}</b>
      <div className="fld" style={{ marginTop: 8 }}><label htmlFor="sb-s">Từ ngày</label><OngNgay id="sb-s" value={f.s} onChange={(v) => doi('s', v)} /></div>
      <div className="fld"><label htmlFor="sb-n">Số ngày</label><OSoNgay id="sb-n" value={f.n} onChange={(v) => doi('n', v)} /></div>
      <div className="fld"><label htmlFor="sb-e">Đến ngày</label><OngNgay id="sb-e" value={f.e} onChange={(v) => doi('e', v)} /></div>
      <div className="fld"><label htmlFor="sb-l">Lý do sửa</label><input id="sb-l" value={f.lydo} placeholder="VD: GV nhập nhầm ngày, học viên xác nhận lại" onChange={(e) => datF({ ...f, lydo: e.currentTarget.value })} /></div>
      {k && (k.error ? <Loi sat="-4px 0 8px">{k.error}</Loi> : (
        <div className="tinh">Đợt này {k.oldDays} → <b>{k.days} ngày</b> · tổng {k.total}/{h.resMax}<br />Kết thúc khoá: {k.endOldText} → <b>{k.endNewText}</b></div>
      ))}
      <div className="soan-n">
        <button className="btn" disabled={!k || !!k.error || !f.lydo.trim() || luu.isPending} onClick={() => luu.mutate(undefined, { onSuccess: dong })}>Lưu sửa</button>
        <button className="btn phu" onClick={dong}>Huỷ</button>
      </div>
    </div>
  )
}
