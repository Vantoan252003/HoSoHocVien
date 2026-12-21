// 19/12 thầy duyệt Chuyển hồ sơ (cả 12 đề xuất, de-xuat-chuyen-ho-so-19-12.md). Máy chủ: backend/app/ho_so/chuyen.py.
// A Đổi tài khoản, A2 Thêm nick phụ: làm ngay (GV, CSKH, Sales). B Đổi người học trong nhà, C Nhượng khoá: Sales/CSKH gửi, Quản lý duyệt.
// Mã khoá giữ nguyên ở mọi kiểu. Có hiệu lực ngay ⇒ nút đỏ, một bước xác nhận, 10 giây Hoàn tác.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDebouncedValue } from '@mantine/hooks'
import { usePreview, useWrite } from '../api'
import type { CauHinhChuyen, Chuyen, EnrollmentDetail, KiemChuyen, LoaiChuyen, MucChuyen, PersonDetail } from '../types'
import { OXungHo } from './ChonXungHo'
import { fmt, fmtS } from '../../core/lib/format'
import { useSession } from '../../core/session'
import { bao } from '../../core/components/GocUi'

const ten1 = (ai: string) => String(ai || '').split(' · ')[0]
const tien = (n: number) => n.toLocaleString('vi-VN') + 'đ'
const so = (t: string) => Number(t.replace(/\D/g, '')) || 0
const gon = (t: string) => (t.replace(/\D/g, '') ? so(t).toLocaleString('vi-VN') : '')

const KIEU: { k: LoaiChuyen; ten: string; ta: string }[] = [
  { k: 'A', ten: 'Đổi tài khoản', ta: 'Cùng một người, đổi FB/Zalo hoặc mất tài khoản cũ.' },
  { k: 'A2', ten: 'Thêm nick phụ', ta: 'Cùng một người, thêm hội thoại người nhà nhắn hộ.' },
  { k: 'B', ten: 'Đổi người học trong nhà', ta: 'Phụ huynh nhường cho con, anh chị em. Quản lý duyệt.' },
  { k: 'C', ten: 'Nhượng khoá', ta: 'Nhượng cho người khác hẳn. Quản lý duyệt.' },
]
const TRANG = [['LON', 'Page lớn'], ['NHO', 'Page nhỏ'], ['ZALO', 'Zalo']] as const
const CHECK: Record<MucChuyen['check'], string> = { 'bat-buoc': 'Bắt buộc', 'neu-moi': 'Nếu người học mới chưa từng học', khong: 'Không cần' }

/** Lần chuyển vừa có hiệu lực → giờ hết Hoàn tác (ms) và người cũ để quay về; để ngoài component cho khỏi mất khi đổi trang */
const VUA: Record<number, { xid: number; den: number; ve: number; code: string }> = {}
const GIU = 10

type Nhap = { fb: string; ten: string; gmail: string; sdt: string; conv: string; page: string; xung: string; ly: string }
const TRONG: Nhap = { fb: '', ten: '', gmail: '', sdt: '', conv: '', page: 'LON', xung: '', ly: '' }

/** Hộp Chuyển hồ sơ mở từ nút trên trang học viên (khoá đang chọn: c) */
export function FormChuyen({ d, c, dong }: { d: PersonDetail; c: EnrollmentDetail; dong: () => void }) {
  const { role, isQl } = useSession()
  const nav = useNavigate()
  const [loai, datLoai] = useState<LoaiChuyen | null>(null)
  const [f, datF] = useState<Nhap>(TRONG)
  const [hoi, datHoi] = useState(false)
  const sua = (p: Partial<Nhap>) => { datF((o) => ({ ...o, ...p })); datHoi(false) }
  const [df] = useDebouncedValue({ loai, ...f }, 250)
  const du = !!loai && (loai === 'A2' ? !!f.conv.trim() : loai === 'A' ? !!(f.fb.trim() || f.conv.trim() || f.gmail.trim() || f.sdt.trim()) : !!(f.fb.trim() && f.gmail.trim()))
  const k = usePreview<KiemChuyen>(['chuyen', c.id], `/enrollments/${c.id}/chuyen/kiem`, df, du && !!df.loai).data
  const kq = du ? k : undefined
  const canDuyet = loai === 'B' || loai === 'C'
  const ngay = !canDuyet || isQl
  const gvKhongGui = role === 'gv' && !isQl
  const gui = useWrite<void, { id: number; hieuLuc: boolean; sid: number }>(() => ({ path: `/enrollments/${c.id}/chuyen`, body: { loai, ...f } }))
  const loiLy = f.ly.trim().length < 3

  const chuyen = () => gui.mutate(undefined, {
    onSuccess: (r) => {
      dong()
      if (!r.hieuLuc) { bao(`Đã gửi yêu cầu ${KIEU.find((x) => x.k === loai)?.ten.toLowerCase()} (${c.code}). Quản lý duyệt xong mới có hiệu lực.`); return }
      VUA[r.sid] = { xid: r.id, den: Date.now() + GIU * 1000, ve: d.student.id, code: c.code }
      bao(`Đã chuyển khoá ${c.code}.`)
      window.scrollTo({ top: 0 })  // dòng Hoàn tác nằm đầu trang
      if (r.sid !== d.student.id) nav(`/hoc-vien/${r.sid}`)
    },
  })

  return (
    <div className="soan" style={{ margin: '12px 0' }} id="formChuyen">
      <b>Chuyển hồ sơ</b> <span className="meta">· {c.code} · mã khoá giữ nguyên</span>
      <div className="chuyen-kieu" role="radiogroup" aria-label="Kiểu chuyển">
        {KIEU.map((x) => {
          const khoa = gvKhongGui && (x.k === 'B' || x.k === 'C')
          return (
            <label key={x.k} className={`ck${loai === x.k ? ' on' : ''}${khoa ? ' tat' : ''}`}>
              <input type="radio" name="kieu-chuyen" checked={loai === x.k} disabled={khoa} onChange={() => { datLoai(x.k); datHoi(false) }} />
              <span><b>{x.ten}</b><span className="meta">{khoa ? 'Sales hoặc CSKH gửi yêu cầu.' : x.ta}</span></span>
            </label>
          )
        })}
      </div>
      {loai && (
        <>
          {loai !== 'A2' && (
            <div className="two fld">
              <div><label htmlFor="ch-fb">{canDuyet ? 'Tên FB người học mới' : 'Tên FB mới'}</label>
                <input id="ch-fb" autoFocus value={f.fb} maxLength={120} placeholder={canDuyet ? '' : 'để trống nếu không đổi'} onChange={(e) => sua({ fb: e.currentTarget.value })} /></div>
              <div><label htmlFor="ch-gm">{canDuyet ? 'Gmail người học mới' : 'Gmail mới'}</label>
                <input id="ch-gm" value={f.gmail} autoComplete="off" placeholder={canDuyet ? 'ten@gmail.com' : 'để trống nếu không đổi'} onChange={(e) => sua({ gmail: e.currentTarget.value })} /></div>
            </div>
          )}
          {canDuyet && (
            <div className="two fld">
              <div><label htmlFor="ch-ten">Họ tên</label><input id="ch-ten" value={f.ten} maxLength={120} onChange={(e) => sua({ ten: e.currentTarget.value })} /></div>
              <div><label htmlFor="ch-sdt">SĐT</label><input id="ch-sdt" inputMode="tel" value={f.sdt} onChange={(e) => sua({ sdt: e.currentTarget.value })} /></div>
            </div>
          )}
          {loai === 'A' && <div className="fld"><label htmlFor="ch-sdt">SĐT mới</label><input id="ch-sdt" inputMode="tel" value={f.sdt} placeholder="để trống nếu không đổi" onChange={(e) => sua({ sdt: e.currentTarget.value })} /></div>}
          <div className="two fld">
            <div><label htmlFor="ch-conv">{loai === 'A2' ? 'Hội thoại nick phụ' : 'Hội thoại Pancake mới'}</label>
              <input id="ch-conv" autoFocus={loai === 'A2'} value={f.conv} autoComplete="off" placeholder="dán đường dẫn hội thoại Pancake" onChange={(e) => sua({ conv: e.currentTarget.value })} /></div>
            <div><label htmlFor="ch-page">Trang</label>
              <select id="ch-page" value={f.page} onChange={(e) => sua({ page: e.currentTarget.value })}>{TRANG.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></div>
          </div>
          {canDuyet && <div className="fld"><label>Xưng hô với người học mới</label><OXungHo value={f.xung || null} trong ghi={(x, xong) => { sua({ xung: x }); xong() }} /></div>}
          <div className="fld"><label htmlFor="ch-ly">Lý do</label>
            <input id="ch-ly" value={f.ly} maxLength={300} placeholder={canDuyet ? 'VD: mẹ nhường khoá cho con' : 'VD: học viên báo mất tài khoản FB cũ'} onChange={(e) => sua({ ly: e.currentTarget.value })} /></div>
          {kq && (kq.error ? <div className="err" style={{ margin: '-4px 0 10px' }}>{kq.error}</div> : (
            <>
              {kq.warnings.map((w, i) => <div key={i} className="canh">{w}</div>)}
              <div className="tinh">
                {canDuyet && <>Khoá {kq.con.trangThai.toLowerCase()}{kq.con.ngay != null ? `, còn ${kq.con.ngay} ngày (${kq.con.pct}%)` : ', chưa kích hoạt'}{kq.con.ketThuc ? `, kết thúc ${kq.con.ketThuc}` : ''}.<br /></>}
                {canDuyet && <>Phí chuyển: <b>{tien(kq.phi)}</b>{kq.phi ? ' (Sales thu qua phiếu chốt, biên lai)' : ''}.<br /></>}
                {canDuyet && <>{kq.canCheck ? 'Người học mới cần Check trình độ.' : 'Không cần Check trình độ.'}<br /></>}
                {canDuyet && <>Bảo lưu đã dùng, ngày cộng, hạn khoá đi theo khoá. Tiến độ người học mới tính từ ngày chuyển.<br /></>}
                {loai === 'A2' ? 'Thêm hội thoại này vào khoá. Không đổi gì khác.'
                  : ngay ? 'Bấm Chuyển thì có hiệu lực ngay.' : 'Gửi xong, Quản lý duyệt mới có hiệu lực.'}
              </div>
            </>
          ))}
          {hoi && ngay && <div className="canh" style={{ margin: '0 0 8px' }}>
            {canDuyet ? `Khoá ${c.code} sẽ sang người học mới ngay. Người cũ chỉ còn xem lại.` : `Sửa thông tin khoá ${c.code} ngay.`}
          </div>}
          <div className="soan-n">
            {!ngay
              ? <button className="btn" disabled={!kq || kq.error !== null || loiLy || gui.isPending} onClick={chuyen}>Gửi yêu cầu</button>
              : hoi
                ? <button className="btn danger" disabled={gui.isPending} onClick={chuyen}>Xác nhận chuyển</button>
                : <button className="btn danger" disabled={!kq || kq.error !== null || loiLy} onClick={() => datHoi(true)}>{loai === 'A2' ? 'Thêm nick phụ' : 'Chuyển'}</button>}
            <button className="btn phu" onClick={hoi ? () => datHoi(false) : dong}>Quay lại</button>
          </div>
        </>
      )}
    </div>
  )
}

/** Dòng Hoàn tác 10 giây trên trang người vừa nhận khoá (hoặc người cũ, kiểu A) */
export function HoanTacChuyen({ sid }: { sid: number }) {
  const nav = useNavigate()
  const [, datNhip] = useState(0)
  const v = VUA[sid]
  const con = v ? Math.ceil((v.den - Date.now()) / 1000) : 0
  useEffect(() => {
    if (con <= 0) return
    const x = setTimeout(() => datNhip((n) => n + 1), 1000)
    return () => clearTimeout(x)
  })
  const hoan = useWrite<void, { sid: number }>(() => ({ path: `/chuyen/${v?.xid}/hoan-tac` }), { ok: 'Đã hoàn tác chuyển hồ sơ.' })
  if (!v || con <= 0) return null
  return (
    <div className="canh hoan-tac-chuyen">
      Vừa chuyển khoá {v.code}.{' '}
      <button className="btn phu sm" disabled={hoan.isPending} onClick={() => hoan.mutate(undefined, {
        onSuccess: (r) => { delete VUA[sid]; if (r.sid !== sid) nav(`/hoc-vien/${r.sid}`, { replace: true }) },
      })}>Hoàn tác ({con})</button>
    </div>
  )
}

const TT: Record<Chuyen['tt'], string> = { cho: 'Chờ Quản lý duyệt', ok: '', no: 'Quản lý không duyệt', rut: 'Đã rút', 'hoan-tac': 'Đã hoàn tác' }

/** Các lần chuyển của một khoá, dưới khối "Các lần đăng ký" */
export function DongChuyen({ h }: { h: EnrollmentDetail }) {
  const { user, isQl } = useSession()
  const toi = user ? `${user.name} · ${user.id}` : ''
  const rut = useWrite<number>((id) => ({ path: `/chuyen/${id}/rut` }), { ok: 'Đã rút yêu cầu chuyển hồ sơ.' })
  const ds = (h.chuyen || []).filter((x) => x.tt !== 'hoan-tac')
  if (!ds.length && !h.vuaChuyen) return null
  return (
    <div className="chuyen-ds">
      {h.vuaChuyen && <div className="meta"><span className="the-vua">Khoá vừa chuyển</span> sang người học này ngày {fmt(h.vuaChuyen)}.</div>}
      {ds.map((x) => (
        <div key={x.id} className="meta" style={x.tt === 'cho' ? { color: 'var(--warn-fg)' } : undefined}>
          {x.ten}{x.tt === 'ok' && x.hieuLuc ? ` ${fmtS(x.hieuLuc.slice(0, 10))}` : ''}
          {x.loai !== 'A2' && x.moi.fb ? ` → ${x.moi.fb}` : ''}{x.loai !== 'A' && x.loai !== 'A2' && x.moi.gmail ? ` (${x.moi.gmail})` : ''}
          {' · '}{ten1(x.aiGui)}{x.tt === 'ok' && x.aiDuyet && x.aiDuyet !== x.aiGui ? `, ${ten1(x.aiDuyet)} duyệt` : ''}{x.tt === 'no' && x.aiDuyet ? ` · ${ten1(x.aiDuyet)}` : ''}
          {TT[x.tt] && ` · ${TT[x.tt]}`}{x.lyQl ? `: ${x.lyQl}` : ''}
          {x.phi > 0 && ` · phí ${tien(x.phi)}`}
          <div>Lý do: {x.ly}</div>
          {x.tt === 'cho' && (x.aiGui === toi || isQl) && <button className="lk" disabled={rut.isPending} onClick={() => rut.mutate(x.id)}>Rút yêu cầu</button>}
        </div>
      ))}
    </div>
  )
}

/** Người đã chuyển hết khoá đi: chỉ còn xem lại (đề xuất mục 6) */
export function DaChuyenDi({ d }: { d: PersonDetail }) {
  const nav = useNavigate()
  if (!d.chuyenDi?.length) return null
  return (
    <section className="card">
      <h3>Khoá đã chuyển đi</h3>
      {d.chuyenDi.map((x) => (
        <div key={x.id} className="reg">
          <b><span className="ma-kh">{x.code}</span></b> đã chuyển sang{' '}
          {x.sidMoi ? <button className="lk" onClick={() => nav(`/hoc-vien/${x.sidMoi}`)}>{x.fbMoi}</button> : x.fbMoi} ngày {fmt(x.ngay)} ({x.ten.toLowerCase()}).
          {x.tienDo && <div className="meta">Tiến độ tới lúc chuyển: {x.tienDo.ten} ({fmtS(x.tienDo.ngay)})</div>}
          <div className="meta">Lý do: {x.ly}</div>
        </div>
      ))}
    </section>
  )
}

/** Một hàng ở tab Chờ duyệt */
export function HangChuyen({ x, Ten, mo, datMo, TuChoi }: {
  x: Chuyen; mo: boolean; datMo: (v: boolean) => void
  Ten: (p: { e: NonNullable<Chuyen['enrollment']>; children: React.ReactNode }) => React.ReactElement
  TuChoi: (p: { placeholder: string; nut: string; ghi: string; dang: boolean; gui: (ly: string) => void; huy: () => void }) => React.ReactElement
}) {
  const nav = useNavigate()
  const [hoi, datHoi] = useState(false)
  const e = x.enrollment
  const duyet = useWrite<void, { sid: number }>(() => ({ path: `/chuyen/${x.id}/duyet` }))
  const khong = useWrite<string>((ly) => ({ path: `/chuyen/${x.id}/tu-choi`, body: { ly } }), { ok: 'Đã ghi lý do. Khoá giữ nguyên.' })
  if (!e) return null
  const c = x.con
  return (
    <div className="row">
      <Ten e={e}>{e.code} · {e.goi} · {ten1(x.aiGui)} gửi {fmtS(x.at.slice(0, 10))}</Ten>
      <div className="viec">
        <b>{x.ten}</b> → {x.moi.fb} ({x.moi.gmail}){x.moi.xung ? ` · xưng ${x.moi.xung}` : ''}
        <div className="meta">Lý do: {x.ly}</div>
        {c && <div className="meta">Khoá {c.trangThai.toLowerCase()}{c.ngay != null ? `, còn ${c.ngay} ngày (${c.pct}%)` : ''}{c.lan ? ` · đã chuyển ${c.lan} lần` : ''}{c.dangBaoLuu ? ' · đang bảo lưu' : ''}</div>}
        <div className="meta">Phí {tien(x.phi)} · {x.canCheck ? 'cần Check trình độ' : 'không cần Check trình độ'}</div>
        {hoi && <div className="canh" style={{ marginTop: 6 }}>Duyệt thì khoá {e.code} sang {x.moi.fb} ngay.</div>}
      </div>
      <div className="nut2">
        {hoi
          ? <button className="btn danger" disabled={duyet.isPending} onClick={() => duyet.mutate(undefined, {
              onSuccess: (r) => { VUA[r.sid] = { xid: x.id, den: Date.now() + GIU * 1000, ve: e.studentId, code: e.code }; bao(`Đã duyệt. Khoá ${e.code} đã sang ${x.moi.fb}.`); nav(`/hoc-vien/${r.sid}`) },
            })}>Xác nhận duyệt</button>
          : <button className="btn danger" onClick={() => datHoi(true)}>Duyệt</button>}
        <button className="btn phu" onClick={() => (hoi ? datHoi(false) : datMo(true))}>{hoi ? 'Quay lại' : 'Không duyệt'}</button>
      </div>
      {mo && <TuChoi placeholder="VD: cần phụ huynh xác nhận (người gửi thấy lý do này)" nut="Không duyệt yêu cầu này" ghi=""
        dang={khong.isPending} gui={(ly) => khong.mutate(ly, { onSuccess: () => datMo(false) })} huy={() => datMo(false)} />}
    </div>
  )
}

/** Quản lý cài điều kiện và phí chuyển (điểm 3, 4, 5): mặc định không chặn, 0đ */
export function CaiDatChuyen({ cfg }: { cfg: CauHinhChuyen }) {
  const [f, datF] = useState<null | { B: Record<keyof MucChuyen, string>; C: Record<keyof MucChuyen, string>; choDangBaoLuu: boolean; choHetHanKichHoat: boolean }>(null)
  const luu = useWrite<void>(() => ({
    path: '/chuyen/cau-hinh', method: 'PUT',
    body: f && {
      B: { phi: so(f.B.phi), conToiThieu: so(f.B.conToiThieu), lanToiDa: so(f.B.lanToiDa), check: f.B.check },
      C: { phi: so(f.C.phi), conToiThieu: so(f.C.conToiThieu), lanToiDa: so(f.C.lanToiDa), check: f.C.check },
      choDangBaoLuu: f.choDangBaoLuu, choHetHanKichHoat: f.choHetHanKichHoat,
    },
  }), { ok: 'Đã lưu điều kiện chuyển hồ sơ.' })
  const mo = () => {
    const h = (m: MucChuyen) => ({ phi: m.phi ? gon(String(m.phi)) : '0', conToiThieu: String(m.conToiThieu), lanToiDa: String(m.lanToiDa), check: m.check })
    datF({ B: h(cfg.B), C: h(cfg.C), choDangBaoLuu: cfg.choDangBaoLuu, choHetHanKichHoat: cfg.choHetHanKichHoat })
  }
  const dong = (k: 'B' | 'C', ten: string) => {
    const m = cfg[k]
    return <li key={k}><b>{ten}</b>: phí {tien(m.phi)} · {m.conToiThieu ? `khoá còn từ ${m.conToiThieu}% thời lượng` : 'không chặn theo thời lượng'} · {m.lanToiDa ? `tối đa ${m.lanToiDa} lần` : 'không giới hạn số lần'} · Check trình độ: {CHECK[m.check].toLowerCase()}</li>
  }
  if (!f) {
    return (
      <section className="nhom">
        <h2>Chuyển hồ sơ</h2>
        <p className="sub">Đổi tài khoản, thêm nick phụ: không phí, không chặn. Hai kiểu đổi người học:</p>
        <ul className="gc">{dong('B', 'Đổi người học trong nhà')}{dong('C', 'Nhượng khoá')}
          <li>Khoá đang bảo lưu: {cfg.choDangBaoLuu ? 'chuyển được' : 'không chuyển được'} · Khoá hết hạn kích hoạt: {cfg.choHetHanKichHoat ? 'chuyển được' : 'không chuyển được'}</li></ul>
        <button className="btn phu" onClick={mo}>Sửa điều kiện</button>
      </section>
    )
  }
  const o = (k: 'B' | 'C', ten: string) => (
    <fieldset key={k} className="fld" style={{ border: 0, padding: 0 }}>
      <b>{ten}</b>
      <div className="two">
        <div><label htmlFor={`cd-${k}-phi`}>Phí chuyển</label><input id={`cd-${k}-phi`} inputMode="numeric" value={f[k].phi} onChange={(e) => datF({ ...f, [k]: { ...f[k], phi: gon(e.currentTarget.value) } })} /></div>
        <div><label htmlFor={`cd-${k}-con`}>Khoá còn tối thiểu (%, 0 = không chặn)</label><input id={`cd-${k}-con`} inputMode="numeric" value={f[k].conToiThieu} onChange={(e) => datF({ ...f, [k]: { ...f[k], conToiThieu: e.currentTarget.value.replace(/\D/g, '') } })} /></div>
      </div>
      <div className="two">
        <div><label htmlFor={`cd-${k}-lan`}>Số lần chuyển tối đa (0 = không giới hạn)</label><input id={`cd-${k}-lan`} inputMode="numeric" value={f[k].lanToiDa} onChange={(e) => datF({ ...f, [k]: { ...f[k], lanToiDa: e.currentTarget.value.replace(/\D/g, '') } })} /></div>
        <div><label htmlFor={`cd-${k}-ck`}>Check trình độ</label>
          <select id={`cd-${k}-ck`} value={f[k].check} onChange={(e) => datF({ ...f, [k]: { ...f[k], check: e.currentTarget.value } })}>
            {(Object.keys(CHECK) as MucChuyen['check'][]).map((v) => <option key={v} value={v}>{CHECK[v]}</option>)}
          </select></div>
      </div>
    </fieldset>
  )
  return (
    <section className="nhom">
      <h2>Chuyển hồ sơ</h2>
      <div className="soan" style={{ maxWidth: 620 }}>
        {o('B', 'Đổi người học trong nhà')}
        {o('C', 'Nhượng khoá')}
        <label className="meta" style={{ display: 'block' }}><input type="checkbox" checked={f.choDangBaoLuu} onChange={(e) => datF({ ...f, choDangBaoLuu: e.currentTarget.checked })} /> Khoá đang bảo lưu vẫn chuyển được</label>
        <label className="meta" style={{ display: 'block', marginBottom: 8 }}><input type="checkbox" checked={f.choHetHanKichHoat} onChange={(e) => datF({ ...f, choHetHanKichHoat: e.currentTarget.checked })} /> Khoá hết hạn kích hoạt vẫn chuyển được</label>
        <div className="soan-n">
          <button className="btn" disabled={luu.isPending} onClick={() => luu.mutate(undefined, { onSuccess: () => datF(null) })}>Lưu</button>
          <button className="btn phu" onClick={() => datF(null)}>Quay lại</button>
        </div>
      </div>
    </section>
  )
}
