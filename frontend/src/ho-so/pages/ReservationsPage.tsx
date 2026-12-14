// Tab Bảo lưu (giáo viên): chép theo renderBL của bản gốc (demo/ho-so-hoc-vien-thu.html).
// Chưa chọn học viên: ô tìm + "Đề xuất từ Pancake" (veDX). Đã chọn: "Thông tin" (veBLHv) bên trái, "Đợt bảo lưu mới" (veBLForm) bên phải.
// Máy chủ kiểm tra ngày (check-reservation) và trả đúng câu báo lỗi của bản gốc; trang chỉ vẽ và gửi.
import { useDebouncedValue } from '@mantine/hooks'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../../core/api/client'
import { HopTagBaoLuu } from '../features/HopTag'
import { usePreview, useSearch, useStudent, useSuggestions, useWrite, useMeta } from '../api'
import type { EnrollmentDetail, EnrollmentSummary, PersonDetail, Suggestion, SuggestionMsg, Suggestions } from '../types'
import { bao, GoiY } from '../../core/components/GocUi'
import { moPancakeChepTen, NutPK } from '../pancake'
import { OngNgay, OSoNgay } from '../../core/components/OngNgay'
import { Pill } from '../../core/components/Pill'
import { copyText, fmt, fmtS } from '../../core/lib/format'
import { ChonXungHo } from '../features/ChonXungHo'
import { DangGuiBai } from '../features/DangGuiBai'
import { congNgay, iso, soNgay, thuHaiToi, tuIso } from '../../core/lib/ngay'
import { tuPK } from '../../core/tro-ly/tuPancake'

type Tin = Pick<SuggestionMsg, 'd' | 't' | 'loai' | 'cau' | 'nguon'>
type FormBL = { s: string; e: string; n: string; lydo: string; go: '' | 'n' | 'e'; tin: string | null }
const formTrong = (): FormBL => ({ s: '', e: '', n: '', lydo: '', go: '', tin: null })

/** Giữ lại khi đổi tab (S.blMa, S.dxChon, S.bl, S.dxMo, S.dxGap bản gốc) */
const nho = {
  ma: null as string | null,
  dxChon: null as { ma: string; t: Tin } | null,
  bl: formTrong(),
  dxMo: null as string | null,
  gap: {} as Record<string, boolean>,
  /** Ô tìm điền sẵn khi Pancake chuyển sang mà không thấy hồ sơ khớp */
  tim: '',
}

const BL_MAX = 90
const mucHan = (dung: number, max: number) => (dung > max ? 'lo' : dung >= max ? 'day' : dung >= max * 0.8 ? 'sap' : '')
const DX_NHOM: Record<string, [string, string]> = { xin: ['Xin bảo lưu', 'p-bl'], lon: ['Chuyện lớn', 'p-bad'], ban: ['Có thể cần', 'p-warn'] }
const DX_LOAI_LOP = (l: string) => (/Tang|tai nạn|Thiên tai/.test(l) ? 'p-bad' : /Xin/.test(l) ? 'p-bl' : 'p-warn')

/** "hôm nay 09:12" / "hôm qua" / "26/11" (dxNgay) */
function dxNgay(t: Tin, homNay: number) {
  const k = homNay - t.d
  const n = k === 0 ? 'hôm nay' : k === 1 ? 'hôm qua' : k === 2 ? 'hôm kia' : fmtS(iso(t.d))
  return n + (t.t && t.t.length > 5 ? ' ' + t.t.slice(6) : '')
}
const DxCau = ({ t }: { t: Tin }) => t.nguon === 'ai'
  ? <div className="dx-cau ai"><span className="meta">Trợ lý tóm tắt:</span> {t.cau}</div>
  : <div className="dx-cau">“{t.cau}”</div>

/** Lý do từ Pancake, hiện trên đầu form khi bảo lưu từ một đề xuất (dxNguCanh) */
function DxNguCanh({ t, homNay }: { t: Tin; homNay: number }) {
  return <div className="dx-nc"><span className="meta">Lý do từ Pancake · {dxNgay(t, homNay)}</span><span className={`pill ${DX_LOAI_LOP(t.loai)}`}>{t.loai}</span><DxCau t={t} /></div>
}

// ---------------------------------------------------------------- đề xuất từ Pancake
function DxHang({ r, mo, homNay, chon, doi }: { r: Suggestion; mo?: 'bo'; homNay: number; chon: (e: EnrollmentSummary, t: Tin) => void; doi: () => void }) {
  const nav = useNavigate()
  const h = r.enrollment!
  const top = r.messages[0], khac = r.messages.slice(1), id = r.conv
  const boQua = useWrite<void>(() => ({ path: `/suggestions/${encodeURIComponent(id)}/dismiss` }), { ok: 'Đã bỏ qua. Xem lại ở mục "Đã bỏ qua".' })
  const hienLai = useWrite<void>(() => ({ path: `/suggestions/${encodeURIComponent(id)}/restore` }))
  return (
    <div className="row dx-r">
      <div>
        <button className="ten" onClick={() => nav(`/hoc-vien/${h.studentId}`)}>{h.fb}</button><NutPK e={h} />
        <div className="meta">{h.code} · {h.goi} · <Pill tone={h.tone}>{h.status}</Pill></div>
      </div>
      <div className="viec">
        <div className="dx-dau"><span className={`pill ${DX_LOAI_LOP(top.loai)}`}>{top.loai}</span><span className="meta">{dxNgay(top, homNay)}</span></div>
        <DxCau t={top} />
        {khac.length > 0 && (
          <>
            <button className="lk" onClick={() => { nho.dxMo = nho.dxMo === id ? null : id; doi() }}>{nho.dxMo === id ? 'Ẩn' : '+' + khac.length + ' tin khác'}</button>
            {nho.dxMo === id && khac.map((t, i) => (
              <div key={i} className="dx-them"><span className={`pill ${DX_LOAI_LOP(t.loai)}`}>{t.loai}</span> <span className="meta">{dxNgay(t, homNay)}</span><DxCau t={t} /></div>
            ))}
          </>
        )}
        {r.teacherDone && <div className="meta" style={{ marginTop: 4 }}>GV đã báo ngày bảo lưu trên Pancake. Hồ sơ chưa có đợt này thì bấm "Bảo lưu" để ghi vào.</div>}
        {r.block && <div className="meta" style={{ marginTop: 4 }}>Không bảo lưu được: {r.block}.</div>}
      </div>
      <div className="nut2">
        {!r.block && <button className="btn" onClick={() => chon(h, top)}>Bảo lưu</button>}
        {h.pancake && <button className="btn phu" onClick={() => moPancakeChepTen(h)}>Mở Pancake</button>}
        {mo === 'bo'
          ? <button className="lk" disabled={hienLai.isPending} onClick={() => hienLai.mutate()}>Hiện lại</button>
          : <button className="lk" disabled={boQua.isPending} onClick={() => boQua.mutate()} title="Đã hỏi, học viên không cần bảo lưu">Bỏ qua</button>}
      </div>
    </div>
  )
}

function DeXuat({ chon }: { chon: (e: EnrollmentSummary, t: Tin) => void }) {
  const q = useSuggestions()
  const [, ve] = useState(0)
  const doi = () => ve((x) => x + 1)
  const DX = q.data as Suggestions | null | undefined
  if (q.isLoading) return <section className="card dx" id="dxBox" style={{ marginTop: 14 }}><p className="meta" style={{ margin: 0 }}>Đang tải…</p></section>
  if (!DX) {
    return (
      <section className="card dx" id="dxBox" style={{ marginTop: 14 }}>
        <h3>Đề xuất từ Pancake</h3>
        <p className="meta" style={{ margin: 0 }}>Chưa có kết quả đọc Pancake. Nếu máy đang đọc thì đọc xong danh sách tự hiện ở đây, không cần tải lại trang.</p>
      </section>
    )
  }
  const homNay = tuIso(DX.today) ?? 0
  const luc = DX.read ? new Date(DX.read) : null
  const gio = luc ? String(luc.getHours()).padStart(2, '0') + ':' + String(luc.getMinutes()).padStart(2, '0') : ''
  const tong = DX.xin.length + DX.lon.length
  const hang = (ds: Suggestion[], mo?: 'bo') => <div className="list">{ds.filter((r) => r.enrollment).map((r) => <DxHang key={r.conv} r={r} mo={mo} homNay={homNay} chon={chon} doi={doi} />)}</div>
  const nhom = (k: 'xin' | 'lon', ds: Suggestion[], sub: string) => ds.length > 0 && (
    <div className="dx-nhom">
      <h4><span className={`pill ${DX_NHOM[k][1]}`}>{DX_NHOM[k][0]}</span> <span className="n">{ds.length}</span><GoiY t={sub} /></h4>
      {hang(ds)}
    </div>
  )
  const gap = (ten: string, ds: Suggestion[], mo: 'bo' | undefined, sub: string) => ds.length > 0 && (
    <details className="dx-gap" open={!!nho.gap[ten]} onToggle={(e) => { nho.gap[ten] = e.currentTarget.open }}>
      <summary>{ten} <span className="n">{ds.length}</span> <span className="meta">{sub}</span></summary>
      {hang(ds, mo)}
    </details>
  )
  return (
    <section className="card dx" id="dxBox" style={{ marginTop: 14 }}>
      <div className="dx-h">
        <div>
          <h3 style={{ margin: 0 }}>Đề xuất từ Pancake<GoiY t={`Học viên nhắn trong ${DX.days} ngày gần nhất có dấu hiệu cần bảo lưu. Máy chỉ đoán theo tin nhắn: mở Pancake đọc kỹ, hỏi lại học viên rồi mới bảo lưu.`} /></h3>
          <p className="meta" style={{ margin: '2px 0 0' }}>Tin {DX.days} ngày gần nhất · đọc lúc {gio} · <span className="dx-song">● tự cập nhật</span></p>
        </div>
        {tong > 0 && <span className="pill p-bl">{tong} cần xem</span>}
      </div>
      {!tong && <p className="meta" style={{ margin: '10px 0 0' }}>Không có học viên nào xin bảo lưu hay báo chuyện lớn trong {DX.days} ngày qua.</p>}
      {nhom('xin', DX.xin, 'nhắn xin bảo lưu, tạm dừng, nghỉ một thời gian')}
      {nhom('lon', DX.lon, 'tai nạn, nhập viện, tang, thiên tai…')}
      {gap('Có thể cần', DX.ban, undefined, 'bận, đi xa, sinh con, đàn hỏng…')}
      {gap('GV đã báo bảo lưu trên Pancake', DX.xong, undefined, 'kiểm tra đã ghi vào hồ sơ chưa')}
      {gap('Không bảo lưu được', DX.khong, undefined, 'hết hạn, gói không có bảo lưu, đã dùng hết đợt…')}
      {gap('Đã bỏ qua', DX.bo, 'bo', '')}
      {DX.hidden > 0 && <p className="meta" style={{ margin: '12px 0 0' }}>Đã ẩn {DX.hidden} học viên đã có đợt bảo lưu mới.</p>}
    </section>
  )
}

// ---------------------------------------------------------------- học viên đã chọn
/** Cột "Thông tin" (veBLHv) */
function BLHv({ h }: { h: EnrollmentDetail }) {
  const dung = h.resUsed, max = h.resMax || BL_MAX, pct = Math.min(100, (dung / max) * 100)
  return (
    <div className="card" id="blHv">
      <h3>Thông tin</h3>
      <dl className="dl">
        <dt>Trạng thái</dt><dd><Pill tone={h.tone}>{h.status}</Pill></dd>
        <dt>Kết thúc khoá</dt><dd>{fmt(h.end)}</dd>
      </dl>
      {h.allowRes && (
        <>
          <div style={{ marginTop: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}><span>Đã bảo lưu</span><b>{dung}/{max} ngày</b></div>
            <div className="bar"><i className={mucHan(dung, max)} style={{ width: pct + '%' }} /></div>
            <div className="meta">{h.reservations.length} đợt</div>
          </div>
          {h.reservations.length ? (
            <table className="dot">
              <thead><tr><th>Đợt</th><th>Từ</th><th>Đến</th><th>Ngày</th><th /></tr></thead>
              <tbody>{h.reservations.map((b) => (
                <tr key={b.id}><td>{b.index}</td><td>{fmtS(b.s)}</td><td>{fmtS(b.e)}</td><td>{b.days}</td>
                  <td><Pill tone={b.tone}>{b.state}</Pill>{!b.pending && <> <span title="Đã chốt">🔒</span></>}
                    {b.tagOff && <div className="meta">Máy tháo tag Bảo lưu {b.tagOff}</div>}</td></tr>
              ))}</tbody>
            </table>
          ) : <p className="meta">Chưa bảo lưu lần nào.</p>}
        </>
      )}
    </div>
  )
}

type KiemBL = { error: string | null; blocked?: boolean; days: number | null; late: boolean; over: boolean; used?: number; after?: number; endOldText?: string; endNewText?: string }

/** Tin báo học viên (tinBL): theo câu GV hay dùng nhất trên Pancake */
const tinBL = (xung: string | null, s: string, e: string, edMoi: string) =>
  `thầy bảo lưu cho mình từ ngày ${fmtS(s)} nha, ngày kết thúc của mình sẽ là ngày ${fmtS(e)} nè\nkhoá học của mình sẽ kéo dài tới ngày ${edMoi} nhé\n\nthầy hẹn gặp lại ${xung || 'em'} sau đợt bảo lưu nhé ^^`

/** Cột "Đợt bảo lưu mới" (veBLForm + veBLTinh + chotBL) */
function BLForm({ h, d }: { h: EnrollmentDetail; d: PersonDetail }) {
  const homNay = useMeta()?.today || ''
  const [f, datF0] = useState<FormBL>(nho.bl)
  const datF = (x: FormBL | ((o: FormBL) => FormBL)) => datF0((o) => { const v = typeof x === 'function' ? x(o) : x; nho.bl = v; return v })
  const [xung, datXung] = useState<string | null>(d.student.salutation)
  const [xungGoc, datXungGoc] = useState(d.student.salutation) // người khác vừa đổi trong hồ sơ ⇒ hiện đúng chữ mới
  if (xungGoc !== d.student.salutation) { datXungGoc(d.student.salutation); datXung(d.student.salutation) }
  // Ô "Số ngày" ăn khớp với "Từ ngày" / "Đến ngày" (dongBo bản gốc)
  const doi = (k: 's' | 'e' | 'n', v: string) => datF((o) => {
    const x = { ...o, [k]: v }
    const s = tuIso(x.s), e = tuIso(x.e), n = +x.n, okN = Number.isInteger(n) && n >= 1 && n <= 3650 && x.n !== ''
    if (k !== 's') x.go = k
    if (k === 'n') { if (s != null && okN) x.e = congNgay(x.s, n) }
    else if (k === 's' && okN && s != null && (e == null || x.go === 'n')) x.e = congNgay(x.s, n)
    else if (s != null && e != null && e > s) x.n = String(e - s)
    return x
  })
  const [df] = useDebouncedValue({ s: f.s || null, e: f.e || null }, 120)
  const k = usePreview<KiemBL>(['bl', h.id], `/enrollments/${h.id}/check-reservation`, df).data
  const chot = useWrite<void, { pending: boolean; days: number }>(() => ({ path: `/enrollments/${h.id}/reservations`, body: { s: f.s, e: f.e, reason: k?.over ? f.lydo.trim() : '' } }))
  // Đổi ngày hoặc xưng hô thì soạn lại tin (bỏ phần GV đã sửa tay), như tb.dataset.k bản gốc
  const ok = !!k && k.days != null && !k.error && !k.over
  const khoa = ok ? [f.s, f.e, xung || ''].join('|') : ''
  const [khoaCu, datKhoaCu] = useState(khoa)
  if (khoaCu !== khoa) { datKhoaCu(khoa); if (f.tin !== null) datF({ ...f, tin: null }) }

  if (!k) return <div className="card" id="blForm"><h3>Đợt bảo lưu mới</h3></div>
  if (k.blocked) return <div className="card" id="blForm"><h3>Đợt bảo lưu mới</h3><div className="chan">{k.error}</div></div>

  const mau = ok ? tinBL(xung, f.s, f.e, k.endNewText || '') : ''
  const tin = f.tin ?? mau
  const nutChu = k.over ? 'Gửi quản lý duyệt' : ok ? 'Chốt & chép tin gửi học viên' : 'Chốt bảo lưu'
  const duoc = k.days != null && !k.error && (!k.over || !!f.lydo.trim())
  const thu = thuHaiToi(homNay)
  const chotBL = async () => {
    if (!duoc || chot.isPending) return
    const chep = k.over ? false : await copyText(tin)
    chot.mutate(undefined, {
      onSuccess: (r) => {
        datF(formTrong())
        bao(r.pending ? 'Đã gửi quản lý duyệt. Chưa cộng ngày cho tới khi duyệt.'
          : `Đã chốt bảo lưu ${r.days} ngày. ` + (chep ? 'Tin đã chép, dán vào Pancake để gửi.' : 'Không chép được tin, hãy báo học viên bằng tay.'))
      },
    })
  }

  return (
    <div className="card" id="blForm">
      <h3>Đợt bảo lưu mới (đợt {h.reservations.length + 1})<GoiY t='Chốt xong vẫn sửa được ở trang học viên (nút "Sửa" cạnh đợt). Mọi lần sửa đều được ghi lại.' /></h3>
      <div className="fld"><label htmlFor="b-s">Từ ngày</label>
        <OngNgay id="b-s" value={f.s} onChange={(v) => doi('s', v)} nhanh={homNay ? [['Hôm nay', homNay], ['Ngày mai', congNgay(homNay, 1)], ['Thứ Hai tới', thu]] : []} /></div>
      <div className="fld"><label htmlFor="b-n">Số ngày<GoiY t='Chọn số ngày thì máy tự tính "Đến ngày", và ngược lại.' /></label><OSoNgay id="b-n" value={f.n} onChange={(v) => doi('n', v)} /></div>
      <div className="fld"><label htmlFor="b-e">Đến ngày</label><OngNgay id="b-e" value={f.e} onChange={(v) => doi('e', v)} /></div>
      <div id="blTinh">
        {k.error ? <div className="err" style={{ margin: '-6px 0 12px' }}>{k.error}</div> : k.days != null && (
          <>
            {k.late && <div className="canh">Ngày bắt đầu đã qua. Kiểm tra lại đúng ngày học viên nghỉ.</div>}
            {k.over && <div className="canh">Vượt quyền: sau đợt này là <b>{k.after}/{h.resMax} ngày</b>. Cần quản lý phòng đào tạo duyệt.</div>}
            <div className="tinh">Đợt này <b>{k.days} ngày</b> · đã dùng {k.used} → <b>{k.after}/{h.resMax}</b><br />Kết thúc khoá: {k.endOldText} → <b>{k.endNewText}</b></div>
          </>
        )}
      </div>
      <div className="fld" id="blLyDo" hidden={!k.over}><label htmlFor="b-lydo">Lý do vượt 90 ngày</label>
        <textarea id="b-lydo" rows={2} value={f.lydo} onChange={(e) => datF({ ...f, lydo: e.currentTarget.value })} /></div>
      <div id="blTin">
        {ok && (
          <div className="soan" style={{ margin: '0 0 12px' }}>
            <div className="soan-h"><span className="pill p-ok" title="Theo tin GV đã gửi trên Pancake">Câu GV hay dùng</span>
              <span className="xh">Xưng hô: <ChonXungHo studentId={h.studentId} value={xung} onDoi={datXung} /></span></div>
            <textarea id="tinbl" rows={4} value={tin} onChange={(e) => datF({ ...f, tin: e.currentTarget.value })} />
            {h.pancake && <div className="soan-n"><button className="lk" onClick={() => moPancakeChepTen(h, h.gmail)}>Mở Pancake, chép tên</button></div>}
          </div>
        )}
      </div>
      <button className="btn lon" id="chot" disabled={!duoc || chot.isPending} onClick={chotBL}>{nutChu}</button>
    </div>
  )
}

/** Tìm học viên cần bảo lưu (#blTim / #blKq) */
function TimBL({ chon }: { chon: (code: string) => void }) {
  const [q, datQ0] = useState(nho.tim)
  const datQ = (v: string) => { nho.tim = v; datQ0(v) }
  const [dq] = useDebouncedValue(q, 120)
  const r = useSearch(dq)
  return (
    <>
      <label className="lbl" htmlFor="blTim">Tìm học viên cần bảo lưu</label>
      <input id="blTim" placeholder="Mã khoá, tên Facebook hoặc Gmail" autoComplete="off" value={q} onChange={(e) => datQ(e.currentTarget.value)}
        style={{ width: '100%', border: '1px solid var(--line)', borderRadius: 10, padding: '10px 12px' }} />
      <div className="kq" id="blKq">
        {dq.trim().length >= 2 && r.data && (
          <div className="list">{r.data.length ? r.data.slice(0, 6).map((h) => (
            <button key={h.id} onClick={() => { datQ(''); chon(h.code) }}>
              <b>{h.fb}</b><span className="meta">{h.code} · {h.goi}</span><span style={{ marginLeft: 'auto' }}><Pill tone={h.tone}>{h.status}</Pill></span>
            </button>
          )) : <div className="trong">Không thấy "{dq.trim().slice(0, 40)}". Thử mã khoá, Gmail hoặc SĐT.</div>}</div>
        )}
      </div>
    </>
  )
}

type TimPK = { how: string; rows: (EnrollmentSummary & { resBlock: string | null })[] }

export function ReservationsPage() {
  const [, ve] = useState(0)
  const doi = () => ve((x) => x + 1)
  const [hoi, datHoi] = useSearchParams()
  const homNay = tuIso(useMeta()?.today) ?? 0
  const chonMa = (ma: string | null, t?: Tin) => {
    nho.ma = ma
    nho.dxChon = ma && t ? { ma, t } : null
    nho.bl = formTrong()
    doi()
  }

  // Từ trang học viên bấm "Bảo lưu" (dibl): /bao-luu?ma=…
  useEffect(() => {
    const ma = hoi.get('ma')
    if (!ma) return
    chonMa(ma)
    datHoi((p) => { p.delete('ma'); return p }, { replace: true })
  }, [hoi]) // eslint-disable-line react-hooks/exhaustive-deps

  // Pancake chuyển sang (viec "bl"): tìm hồ sơ khớp, mở form bảo lưu có sẵn lý do (apTuPK bản gốc)
  useEffect(() => {
    const chay = () => {
      if (tuPK.xemCho()?.viec !== 'bl') return
      const d = tuPK.lay()!
      api<TimPK>('/pancake/find', { body: { conv: d.conv || '', ma: d.ma || [], gmail: d.gmail || [] } }).then((r) => {
        const h = r.rows.find((x) => !x.resBlock) || r.rows[0]
        if (h) {
          let t: Tin
          if (d.lyDo) {
            const [dd, mm, yy] = d.lyDo.t.slice(0, 10).split('/')
            t = { d: soNgay(+yy, +mm, +dd), t: d.lyDo.t.slice(0, 5) + ' ' + d.lyDo.t.slice(11, 16), loai: 'Xin bảo lưu', cau: d.lyDo.cau, nguon: 'tin' }
          } else t = { d: homNay, t: '', loai: 'Xin bảo lưu', cau: d.troLy || 'Trợ lý đoán phiên này là bảo lưu.', nguon: 'ai' }
          chonMa(h.code, t)
          bao(`Đã mở bảo lưu cho ${h.fb} (${h.code}), tìm theo ${r.how}.`)
        } else {
          nho.tim = (d.ma || [])[0] || (d.gmail || [])[0] || d.ten || ''
          chonMa(null)
          bao('Không thấy hồ sơ khớp với hội thoại này. Kiểm tra ô tìm bên dưới.')
        }
      }).catch(() => bao('Không tìm được hồ sơ từ Pancake. Thử lại.'))
    }
    chay()
    return tuPK.nghe(chay)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const ma = nho.ma
  const tim = useQuery({ queryKey: ['by-code', ma], queryFn: () => api<EnrollmentSummary>('/enrollments/by-code/' + ma), enabled: !!ma, retry: false })
  const sv = useStudent(tim.data?.studentId ?? 0)
  const h = sv.data?.enrollments.find((x) => x.code === ma)
  useEffect(() => { if (ma && tim.isError) { bao(`Không thấy hồ sơ ${ma}.`); chonMa(null) } }, [tim.isError]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div className="card">
        {ma ? (
          <div className="chon">
            <span>{h ? <><b>{h.fb}</b> · {h.code} · {h.goi}</> : <>Đang mở {ma}…</>}</span>
            <button className="lk" onClick={() => chonMa(null)}>Đổi học viên</button>
          </div>
        ) : <TimBL key={nho.tim} chon={(c) => chonMa(c)} />}
        {ma && nho.dxChon?.ma === ma && <DxNguCanh t={nho.dxChon.t} homNay={homNay} />}
      </div>
      {ma ? (
        h && sv.data && (
          <div className="grid2" style={{ marginTop: 14 }}>
            <BLHv h={h} />
            <BLForm key={h.id} h={h} d={sv.data} />
          </div>
        )
      ) : <>
        <DangGuiBai />
        <DeXuat chon={(e, t) => { chonMa(e.code, t); window.scrollTo(0, 0) }} />
        {/* 02/12: ô "Máy tập gắn, tháo tag Bảo lưu" dưới đề xuất (hopTagGV bản gốc) */}
        <div id="hopTagGV" style={{ marginTop: 14 }}><HopTagBaoLuu /></div>
      </>}
    </>
  )
}
