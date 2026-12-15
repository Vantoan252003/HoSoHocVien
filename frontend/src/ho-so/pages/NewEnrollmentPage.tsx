// Hồ sơ mới / Gia hạn, y chang renderMoi bản gốc: form bên trái, cột phải có Xem trước, Hồ sơ mới gần đây, Thiếu mã khoá trên Pancake.
// Máy chủ kiểm từng ô và tính xem trước (/enrollments/check); chữ đỏ chỉ hiện ở ô đã gõ, hoặc sau lần bấm Lưu đầu tiên.
import { useDebouncedValue } from '@mantine/hooks'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../../core/api/client'
import { OXungHo } from '../features/ChonXungHo'
import { useDangBan, useMissingCodes, usePreview, useRecent, useSearch, useWrite, useMeta } from '../api'
import type { CheckNew, DangBan, EnrollmentSummary, PersonDetail } from '../types'
import { bao, GoiY } from '../../core/components/GocUi'
import { NutPK } from '../pancake'
import { OngNgay } from '../../core/components/OngNgay'
import { Pill } from '../../core/components/Pill'
import { copyText, fmtS, pancakeUrl } from '../../core/lib/format'
import { congNgay, thuHaiToi } from '../../core/lib/ngay'
import { useSession } from '../../core/session'
import { gui } from '../../core/tro-ly/kenh'
import { baoTuLuu, tuPK, type DuLieuPK } from '../../core/tro-ly/tuPancake'

interface Form {
  regType: 'first' | 'renewal'
  previousId: number | null
  fb: string
  gmail: string
  fullName: string
  phone: string
  goi: string
  /** 15/12: món đã chọn trong bảng Sản phẩm & giá (null = chọn thẳng gói) */
  mon: number | null
  course: string | null
  studyPath: string
  rd: string | null
  sd: string | null
  /** Xưng hô người dùng vừa chọn; null = chưa đụng tới, máy chủ giữ chữ đang lưu. xungCu = chữ đang lưu lúc chọn */
  salutation: string | null
  xungCu: string | null
}
type Cu = { id: number; fb: string; code: string; goi: string; status: string }
type TuPKHien = DuLieuPK & { ma0: string | null; cach: string; hs: string[] }
type Vua = EnrollmentSummary & { regType: string }

/** Giữ form khi rời tab rồi quay lại (S.f bản gốc) */
const nho: { f: Form | null; cu: Cu | null; cham: Record<string, boolean>; thuLuu: boolean; tuPK: TuPKHien | null; vua: Vua[] } = { f: null, cu: null, cham: {}, thuLuu: false, tuPK: null, vua: [] }
const TU_LUU_DA = new Set<string>()

// Khoá lỗi máy chủ → ô trên form
const O: Record<string, string> = { fb: 'fb', gmail: 'gmail', phone: 'sdt', rd: 'rd', sd: 'sd', previousId: 'cu', code: 'ma' }

/** Điền sẵn từ một hồ sơ cũ (chongh / sanggh / dighgh bản gốc) */
async function tuHoSoCu(sid: number, eid: number): Promise<{ cu: Cu; f: Partial<Form> } | null> {
  const d = await api<PersonDetail>('/students/' + sid)
  const h = d.enrollments.find((e) => e.id === eid) || d.enrollments[d.enrollments.length - 1]
  if (!h) return null
  return {
    cu: { id: h.id, fb: h.fb, code: h.code, goi: h.goi, status: h.status },
    f: { regType: 'renewal', previousId: h.id, fb: h.fb, phone: d.student.phones[0] || h.phone || '', fullName: h.fullName || '', studyPath: h.studyPath || '', gmail: h.gmail, course: h.course, goi: h.goi, mon: null },
  }
}

function HopMoiGan({ T }: { T: string }) {
  const nav = useNavigate()
  const r = useRecent().data
  const vua = nho.vua, bo = new Set(vua.map((x) => x.id))
  const so = (r?.rows || []).filter((h) => !bo.has(h.id)).slice(0, Math.max(0, 15 - vua.length))
  const ds: (Vua & { rd?: string })[] = [...vua, ...so]
  const homQua = congNgay(T, -1)
  const ngay = (h: Vua & { rd?: string }) => bo.has(h.id) ? 'vừa nhập' : h.rd === T ? 'hôm nay' : h.rd === homQua ? 'hôm qua' : fmtS(h.rd)
  return (
    <section className="card moi-gan">
      <h3>Hồ sơ mới <span className="meta" style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}>· hôm nay {r?.todayCount ?? 0}</span></h3>
      {ds.length ? (
        <div className="mg-ds">{ds.map((h) => (
          <button key={h.id} className="mg" onClick={() => nav(`/hoc-vien/${h.studentId}`)}>
            <span className="mg-t"><b>{h.fb}</b><span className="meta">{h.code} · {h.goi} · {h.regType === 'renewal' ? 'gia hạn' : 'mới'}</span></span>
            <span className={`meta${bo.has(h.id) || h.rd === T ? ' mg-nay' : ''}`}>{ngay(h)}</span>
          </button>
        ))}</div>
      ) : <div className="meta">Chưa có hồ sơ nào.</div>}
    </section>
  )
}

/** Thiếu mã khoá trên Pancake (hopThieuMa): chỉ Sales và Quản lý thấy */
function HopThieuMa() {
  const { user } = useSession()
  const coXem = user?.role === 'sales' || user?.role === 'ql'
  const q = useMissingCodes()
  const ds = q.data?.rows || []
  if (!coXem || !ds.length) return null
  const tim = (r: (typeof ds)[number]) => {
    gui('cho-ma', { ma: r.baseCode, ten: r.fb, dong: r.note }) // tiện ích nhớ 30 phút: mở đúng hội thoại thì mời điền dòng mã
    const ten = r.pancake?.name || r.fb
    window.open('https://pancake.vn/hocvienlegato', 'pancake-cskh', 'noopener')
    copyText(ten).then((ok) => bao(ok ? `Đã chép tên "${ten}". Dán vào ô tìm trên Pancake, mở đúng người thì khung Trợ lý mời điền mã ${r.baseCode}.` : `Tìm "${ten}" trên Pancake.`))
  }
  return (
    <section className="card moi-gan" id="tm-hop">
      <h3>Thiếu mã khoá trên Pancake <span className="meta" style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 400 }}>· {ds.length}</span>
        <GoiY t="Máy đọc ghi chú Pancake 30 phút một lần. Mở hội thoại, khung Trợ lý điền sẵn dòng mã vào ô ghi chú, nhấn Enter là xong." /></h3>
      <div className="mg-ds tm-ds">{ds.map((r) => (
        <div className="mg" key={r.id}>
          <span className="mg-t"><b>{r.fb}</b><span className="meta">{r.code} · {r.tt === 'thieu' ? 'ghi chú chưa có mã' : 'chưa tìm được hội thoại'}</span></span>
          {r.tt === 'thieu' && r.conv && r.page === 'LON'
            ? <a className="btn phu sm" href={pancakeUrl(r.conv)} target="pancake-cskh" rel="noopener">Mở Pancake</a>
            : <button className="btn phu sm" onClick={() => tim(r)}>Tìm trên Pancake</button>}
        </div>
      ))}</div>
    </section>
  )
}

/** Ô tìm hồ sơ cũ khi chọn Gia hạn */
function TimCu({ chon, sangMoi }: { chon: (sid: number, eid: number) => void; sangMoi: () => void }) {
  const [q, datQ] = useState('')
  const [dq] = useDebouncedValue(q, 150)
  const r = useSearch(dq)
  return (
    <>
      <input id="ghTim" placeholder="Tìm mã khoá, tên Facebook hoặc Gmail" autoComplete="off" value={q} onChange={(e) => datQ(e.currentTarget.value)} />
      <div className="kq" id="ghKq">
        {dq.trim().length >= 2 && r.data && (
          <div className="list">{r.data.length ? r.data.slice(0, 6).map((h) => (
            <button key={h.id} onClick={() => chon(h.studentId, h.id)}>
              <b>{h.fb}</b><span className="meta">{h.code} · {h.goi}</span><span style={{ marginLeft: 'auto' }}><Pill tone={h.tone}>{h.status}</Pill></span>
            </button>
          )) : (
            <div className="trong">Không thấy "{dq.trim().slice(0, 40)}". Thử mã khoá, Gmail hoặc SĐT. Chưa có hồ sơ thì <button className="lk" onClick={sangMoi}>đăng ký lần đầu →</button></div>
          )}</div>
        )}
      </div>
    </>
  )
}

/** Ô "Điền từ Pancake" (bangTuPK) */
function BangTuPK({ d, f, dien, bo }: { d: TuPKHien; f: Form; dien: (k: 'gmail' | 'phone', v: string) => void; bo: () => void }) {
  const hien = (x: string) => (x.length === 10 ? x.slice(0, 4) + ' ' + x.slice(4, 7) + ' ' + x.slice(7) : x)
  const g = (d.gmail || []).filter((v) => v && v !== f.gmail), p = (d.sdt || []).filter((v) => v && v !== f.phone)
  return (
    <div className="dx-nc" style={{ margin: '0 0 14px' }}>
      <span className="meta">Điền từ Pancake</span><span className="pill p-moi">{d.ma0 ? 'Gia hạn · hồ sơ cũ ' + d.ma0 : 'Chưa có hồ sơ · Đăng ký lần đầu'}</span>
      <div className="dx-cau">{d.ma0 ? `Tìm thấy theo ${d.cach}${d.hs.length > 1 ? ` (${d.hs.length} hồ sơ, đã chọn hồ sơ mới nhất)` : ''}.` : 'Không thấy hồ sơ nào khớp hội thoại, mã khoá hay Gmail.'} Kiểm tra lại từng ô trước khi lưu.</div>
      {(g.length > 0 || p.length > 0) && (
        <div className="nhanh" style={{ flexBasis: '100%' }}>
          {g.length > 0 && <><span className="meta">Gmail khác trong chat:</span>{g.map((v) => <button key={v} onClick={() => dien('gmail', v)}>{v}</button>)}</>}
          {p.length > 0 && <><span className="meta">SĐT trong chat:</span>{p.map((v) => <button key={v} onClick={() => dien('phone', v)}>{hien(v)}</button>)}</>}
        </div>
      )}
      <button className="lk" onClick={bo}>Bỏ điền</button>
    </div>
  )
}

export function NewEnrollmentPage() {
  const meta = useMeta()
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const T = meta?.today || ''
  const trang = (): Form => ({ regType: 'first', previousId: null, fb: '', gmail: '', fullName: '', phone: '', goi: meta?.defaultPackage ?? '', mon: null, course: meta?.courses[0] ?? null, studyPath: '', rd: T || null, sd: null, salutation: null, xungCu: null })
  const [f, datF0] = useState<Form>(() => nho.f || trang())
  const [cu, datCu0] = useState<Cu | null>(nho.cu)
  const [cham, datCham0] = useState(nho.cham)
  const [thuLuu, datThuLuu0] = useState(nho.thuLuu)
  const [tuPKHien, datTuPK0] = useState<TuPKHien | null>(nho.tuPK)
  const [, ve] = useState(0)
  const datF = (x: Form) => { nho.f = x; datF0(x) }
  const datCu = (x: Cu | null) => { nho.cu = x; datCu0(x) }
  const datCham = (x: Record<string, boolean>) => { nho.cham = x; datCham0(x) }
  const datThuLuu = (x: boolean) => { nho.thuLuu = x; datThuLuu0(x) }
  const datTuPK = (x: TuPKHien | null) => { nho.tuPK = x; datTuPK0(x) }
  const [df] = useDebouncedValue(f, 200)
  const pv = usePreview<CheckNew>(['new'], '/enrollments/check', df)
  const k = pv.data
  // 15/12 thầy: hồ sơ mới chỉ chọn món đang bán (Tự học, Sửa bài, Đồng hành) và gói chưa nghỉ hưu. Chưa đọc được bảng giá thì như cũ.
  const dangBan = useDangBan().data
  const chonGoi: { key: string; ten: string; goi: string | null; mon: number | null; tag: boolean }[] = dangBan
    ? [...dangBan.mon.map((m) => ({ key: 'm' + m.id, ten: m.ten, goi: m.goi, mon: m.id, tag: m.tagDH })),
      ...dangBan.goi.map((g) => ({ key: g.ma, ten: g.ma, goi: g.ma, mon: null, tag: false }))]
    : (meta?.packages || []).map((p) => ({ key: p.code, ten: p.code, goi: p.code, mon: null, tag: false }))
  const dangChon = (x: (typeof chonGoi)[number]) => (x.mon ? f.mon === x.mon : (f.mon ?? null) === null && f.goi === x.goi)
  const luu = useWrite<Form, { id: number; code: string; studentId: number; pancakeNote: string }>((b) => ({ path: '/enrollments', body: b }))

  const set = (p: Partial<Form>, o?: string) => { datF({ ...f, ...p }); if (o && !cham[o]) datCham({ ...cham, [o]: true }) }
  const loi = (o: string) => {
    if (!k || !(cham[o] || thuLuu)) return ''
    const key = Object.keys(O).find((x) => O[x] === o)
    return (key && k.errors[key]) || ''
  }
  const chonCu = (sid: number, eid: number, giu?: Partial<Form>) =>
    tuHoSoCu(sid, eid).then((r) => { if (!r) return; datCu(r.cu); datF({ ...(nho.f || f), ...r.f, ...giu }) })

  // Mở từ nút "Gia hạn" trên trang học viên
  useEffect(() => {
    const eid = Number(sp.get('gia-han')), sid = Number(sp.get('hv'))
    if (eid && sid) {
      setSp({}, { replace: true })
      datCham({}); datThuLuu(false); datTuPK(null); datF(trang())
      chonCu(sid, eid)
    }
  }, [sp]) // eslint-disable-line react-hooks/exhaustive-deps

  // Từ Pancake chuyển sang (Sales bấm trên khung Trợ lý)
  useEffect(() => {
    const ap = () => {
      const d = tuPK.xemCho()
      if (!d || d.viec === 'bl') return
      tuPK.lay()
      api<{ how: string; rows: (EnrollmentSummary & { gmail: string })[] }>('/pancake/find', { body: { conv: d.conv || '', ma: d.ma || [], gmail: d.gmail || [] } }).then(async (r) => {
        const h = r.rows[0]
        const hien: TuPKHien = { ...d, ma0: h ? h.code : null, cach: r.how, hs: r.rows.map((x) => x.code) }
        let x = trang()
        let c: Cu | null = null
        if (h) {
          const o = await tuHoSoCu(h.studentId, h.id)
          if (o) {
            c = o.cu
            x = { ...x, ...o.f, gmail: o.f.gmail || (d.gmail || [])[0] || '', phone: o.f.phone || (d.sdt || [])[0] || '' }
          }
        } else {
          x = { ...x, fb: d.ten || '', gmail: (d.gmail || [])[0] || '', phone: (d.sdt || [])[0] || '' }
          if (d.goi && meta?.packages.some((p) => p.code === d.goi)) x.goi = d.goi
          if (d.khoa && meta?.courses.includes(d.khoa)) x.course = d.khoa
        }
        // Sales đã xem lại trên khung Trợ lý (gmail, gói, ngày bắt đầu) ⇒ lấy đúng số đó
        if (d.sales) {
          if (d.sales.gmail) x.gmail = d.sales.gmail
          if (d.sales.goi && meta?.packages.some((p) => p.code === d.sales!.goi)) x.goi = d.sales.goi
          if (d.sales.mon) {
            const m = (await api<DangBan>('/san-pham/dang-ban').catch(() => null))?.mon.find((y) => y.id === d.sales!.mon)
            if (m?.goi) { x.goi = m.goi; x.mon = m.id }
          }
          x.sd = h ? null : d.sales.sd || null
        }
        datCham({}); datThuLuu(false); datTuPK(hien); datCu(c); datF(x)
        // Sales đã bấm Chốt trên Pancake ⇒ lưu luôn nếu không có ô nào sai; có vấn đề thì để form mở, báo về Pancake
        if (d.sales?.tuLuu) {
          const key = (d.conv || '') + '|' + (d.luc || '')
          if (TU_LUU_DA.has(key)) return
          TU_LUU_DA.add(key)
          const kq = await api<CheckNew>('/enrollments/check', { body: x })
          const sai = Object.values(kq.errors)[0] || (kq.warnings[0] && (typeof kq.warnings[0] === 'string' ? kq.warnings[0] : kq.warnings[0].text))
          if (sai) { datThuLuu(true); baoTuLuu(d, false, sai); bao('Cần kiểm lại trước khi lưu: ' + sai); return }
          luuThat(x, hien)
          baoTuLuu(d, true, '')
          return
        }
        bao(h ? `Đã điền gia hạn cho ${h.fb} (hồ sơ cũ ${h.code}). Kiểm tra rồi bấm Lưu.` : 'Chưa có hồ sơ: đã điền Đăng ký lần đầu. Kiểm tra rồi bấm Lưu.')
      })
    }
    ap()
    return tuPK.nghe(ap)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const luuThat = (x: Form, pk: TuPKHien | null) => luu.mutate(x, {
    onSuccess: (r) => {
      nho.vua = [{ id: r.id, code: r.code, studentId: r.studentId, fb: x.fb.trim(), goi: x.goi, regType: x.regType, baseCode: r.code, status: '', tone: 'mute', pancake: null }, ...nho.vua]
      let veKhung = false
      if (pk?.conv) { gui('ve-pancake', { conv: pk.conv, ma: r.code, ghiChu: r.pancakeNote }); veKhung = true }
      datF(trang()); datCu(null); datCham({}); datThuLuu(false); datTuPK(null); ve((n) => n + 1)
      bao(`Đã thêm ${r.code} vào tab ${x.goi}.` + (veKhung ? ' Dòng ghi chú đã gửi về khung Trợ lý trên Pancake.' : ''))
    },
  })
  // Chọn xưng hô xong mới đổi sang người khác đã có xưng hô riêng thì bỏ chữ vừa chọn, không ghi đè nhầm người
  const xungLuu = k?.salutation ?? null
  const xungChon = f.salutation && f.xungCu === xungLuu ? f.salutation : null
  const bamLuu = () => {
    if (!k || f !== df || Object.keys(k.errors).length) { datThuLuu(true); if (!k || Object.keys(k.errors).length) { bao('Còn ô chưa đúng, xem chữ đỏ.'); return } }
    luuThat({ ...f, salutation: xungChon }, tuPKHien)
  }

  if (!meta) return null
  const trung = k?.warnings.find((w) => typeof w !== 'string' && w.enrollmentId) as { text: string; enrollmentId: number; studentId: number } | undefined
  const p = k?.preview
  const ngayMai = congNgay(T, 1)

  return (
    <>
      <div className="grid2">
        <div className="card">
          {tuPKHien && tuPKHien.viec !== 'bl' && (
            <BangTuPK d={tuPKHien} f={f} dien={(kk, v) => set({ [kk]: v })} bo={() => { datTuPK(null); datCu(null); datF(trang()) }} />
          )}
          <div className="fld"><span className="lbl">Loại</span>
            <div className="seg sm">{(['first', 'renewal'] as const).map((x) => (
              <button key={x} className={f.regType === x ? 'on' : ''} onClick={() => { set({ regType: x, ...(x === 'first' ? { previousId: null } : {}) }); if (x === 'first') datCu(null) }}>{x === 'first' ? 'Đăng ký lần đầu' : 'Gia hạn'}</button>
            ))}</div>
          </div>
          {f.regType === 'renewal' && (
            <div className="fld"><span className="lbl">Hồ sơ cũ</span>
              {cu ? (
                <div className="chon"><span><b>{cu.fb}</b> · {cu.code} · {cu.goi} · {cu.status.toLowerCase()}</span><button className="lk" onClick={() => { datCu(null); set({ previousId: null }) }}>Đổi</button></div>
              ) : <TimCu chon={(sid, eid) => chonCu(sid, eid)} sangMoi={() => { set({ regType: 'first', previousId: null }); datCu(null) }} />}
              <div className="err">{loi('cu')}</div>
            </div>
          )}
          <div className="cap">
            <div className="fld"><label htmlFor="f-fb">Tên Facebook</label><input id="f-fb" value={f.fb} onChange={(e) => set({ fb: e.currentTarget.value }, 'fb')} /><div className="err">{loi('fb')}</div></div>
            <div className="fld"><label htmlFor="f-gmail">Gmail</label><input id="f-gmail" value={f.gmail} autoComplete="off" onChange={(e) => set({ gmail: e.currentTarget.value }, 'gmail')} /><div className="err">{loi('gmail')}</div></div>
          </div>
          <div id="trung" style={{ margin: '-6px 0 14px' }}>
            {trung && f.regType === 'first' && (
              <div className="canh" style={{ margin: '8px 0 0' }}>{trung.text} <button className="lk" onClick={() => chonCu(trung.studentId, trung.enrollmentId)}>Chuyển sang Gia hạn</button></div>
            )}
          </div>
          <div className="cap">
            <div className="fld"><label htmlFor="f-ten">Họ &amp; Tên đầy đủ <span className="meta">(không bắt buộc)</span><GoiY t="Dùng trong lộ trình cá nhân, phiếu theo dõi tiến độ, chứng nhận tốt nghiệp." /></label>
              <input id="f-ten" value={f.fullName} onChange={(e) => set({ fullName: e.currentTarget.value })} /></div>
            <div className="fld"><label htmlFor="f-sdt">Số điện thoại <span className="meta">(không bắt buộc)</span></label>
              <input id="f-sdt" value={f.phone} inputMode="tel" autoComplete="off" onChange={(e) => set({ phone: e.currentTarget.value }, 'sdt')} /><div className="err">{loi('sdt')}</div></div>
          </div>
          <div className="xh" style={{ margin: '-2px 0 14px' }}>Xưng hô: <OXungHo key={`${cu?.id ?? ''}|${xungLuu ?? ''}`} value={xungChon ?? xungLuu} trong={!xungLuu} ghi={(x, xong) => { set({ salutation: x || null, xungCu: xungLuu }); xong() }} /></div>
          <div className="fld two">
            <div><span className="lbl">Gói</span>
              <div className="seg sm">{chonGoi.map((x) => (
                <button key={x.key} className={dangChon(x) ? 'on' : ''} disabled={!x.goi}
                  title={x.goi ? `Tính ngày theo ${x.goi}` : 'Quản lý chưa chọn cách tính ngày cho món này'} onClick={() => x.goi && set({ goi: x.goi, mon: x.mon })}>{x.ten}</button>
              ))}</div>
              {chonGoi.find((x) => x.mon && x.mon === f.mon)?.tag && <div className="meta">Cần tag Đồng hành trên Pancake</div>}
              <div className="err">{chonGoi.some(dangChon) ? k?.errors.goi || '' : 'Chọn một món đang bán.'}</div>
            </div>
            <div><label htmlFor="f-khoa">Khoá học</label>
              <select id="f-khoa" value={f.course || ''} onChange={(e) => set({ course: e.currentTarget.value })}>
                {(f.course && !meta.courses.includes(f.course) ? [f.course, ...meta.courses] : meta.courses).map((x) => <option key={x}>{x}</option>)}
              </select></div>
          </div>
          <div className="cap">
            <div className="fld"><label htmlFor="f-lt">Lộ trình cá nhân <span className="meta">(không bắt buộc)</span></label>
              <select id="f-lt" value={f.studyPath} onChange={(e) => set({ studyPath: e.currentTarget.value })}>
                <option value="">— Chưa chọn —</option>
                {(f.studyPath && !meta.studyPaths.includes(f.studyPath) ? [f.studyPath, ...meta.studyPaths] : meta.studyPaths).map((x) => <option key={x}>{x}</option>)}
              </select></div>
            <div className="fld"><span className="lbl">Mã khoá học</span>
              <div className="chon xam"><b>{k?.code || ''}</b><span className="meta">Máy tự cấp, không trùng mã cũ</span></div><div className="err">{k?.errors.code || ''}</div></div>
          </div>
          <div className="fld two">
            <div><label htmlFor="f-rd">Ngày đăng ký<GoiY t="Ngày học viên đóng đủ học phí." /></label>
              <OngNgay id="f-rd" value={f.rd || ''} onChange={(v) => set({ rd: v || null }, 'rd')} nhanh={[['Hôm nay', T], ['Hôm qua', congNgay(T, -1)]]} />
              <div className="err">{loi('rd')}</div></div>
            <div><label htmlFor="f-sd">Ngày bắt đầu học</label>
              <OngNgay id="f-sd" value={f.sd || ''} onChange={(v) => set({ sd: v || null }, 'sd')} nhanh={[['Ngày mai', ngayMai], ['Hôm nay', T], ['Thứ Hai tới', thuHaiToi(T)]]} />
              <small>Để trống nếu chưa hẹn.</small><div className="err">{loi('sd')}</div></div>
          </div>
          <div className="luu-dinh"><button className="btn lon" id="luu" disabled={luu.isPending} onClick={bamLuu}>Lưu hồ sơ</button></div>
        </div>
        <div className="cot">
          <aside className="card prev" id="prev">
            <h3>Xem trước</h3>
            {p && (
              <>
                <dl className="dl">
                  <dt>Trạng thái</dt><dd><Pill tone={p.tone}>{p.status}</Pill></dd>
                  <dt>Ngày kết thúc</dt><dd>{p.endText}{p.end != null && <div className="cach">{p.formula}</div>}</dd>
                  {p.learnDays != null && <><dt>Số ngày học</dt><dd>{p.learnDays} ngày</dd></>}
                </dl>
                <div className="goiy">{p.hints.map((x, i) => {
                  const j = x.indexOf('nhắc học ngày')
                  return <div key={i}>{j >= 0 ? <>{x.slice(0, j)}<b>nhắc học</b>{x.slice(j + 8)}</> : x}</div>
                })}</div>
                {p.pancakeNote && (
                  <div className="gc-pk"><div className="meta">Dòng ghi chú cho Pancake</div>
                    <div className="gc-pk-d"><code>{p.pancakeNote}</code>
                      <button className="btn phu sm" onClick={() => copyText(p.pancakeNote).then((ok) => bao(ok ? 'Đã chép dòng ghi chú. Dán vào ô Ghi chú trên Pancake.' : 'Không chép được.'))}>Chép</button></div></div>
                )}
              </>
            )}
          </aside>
          <HopMoiGan T={T} />
          <HopThieuMa />
        </div>
      </div>
      {nho.vua.length > 0 && (
        <section className="nhom vua"><h2>Đã nhập lúc này <span className="n">{nho.vua.length}</span></h2>
          <div className="list">{nho.vua.map((h) => (
            <div className="row" key={h.id}>
              <div><button className="ten" onClick={() => nav(`/hoc-vien/${h.studentId}`)}>{h.fb}</button><NutPK e={h} /><div className="meta">{h.code} · {h.goi} · {h.regType === 'renewal' ? 'Gia hạn' : 'Đăng ký lần đầu'}</div></div>
              <div className="viec" /><div />
            </div>
          ))}</div>
        </section>
      )}
    </>
  )
}
