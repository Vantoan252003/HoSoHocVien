// Tab Đơn (Sales, Quản lý). Thầy 19/12 (câu 28): ghi chú đơn có phân loại thay phần ghi chú của sheet Sales, là chỗ Sales nói với
// bên vận đơn; phiếu chốt → Tạo hồ sơ → thẳng lên đây. BÍ THƯ chốt: 4 loại, Sales và Quản lý sửa, xoá mềm có người và giờ.
// Máy chủ: backend/app/ho_so/don.py. Mầm của web Sales thay sheet Sales.
import { useDebouncedValue } from '@mantine/hooks'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, ApiError } from '../../core/api/client'
import { Loading } from '../../core/components/bits'
import { fmt, fmtDu, isoOf } from '../../core/lib/format'
import { useWrite } from '../api'

const homNay = () => isoOf(new Date()) || ''

type Loai = 'van-don' | 'thanh-toan' | 'don-hoc' | 'khac'
interface GhiChu { id: number; loai: Loai; noiDung: string; by: string; at: string | null; suaBy: string | null; suaAt: string | null; xoaBy: string | null; xoaAt: string | null }
interface Don {
  id: number; code: string; studentId: number; fb: string; goi: string; regType: 'first' | 'renewal'; rd: string | null; createdBy: string
  diaChi: string; khuVuc: string; diaChiBy: string; diaChiAt: string | null; ghiChu: GhiChu[]
  /** 19/12 SCT mục 10: khách trả một phần học phí */
  traNot: { daTra: number; conLai: number; han: string; traDuAt: string | null; traDuBy: string | null } | null
}
interface DsDon { loai: Record<Loai, string>; ds: Don[]; conNua: boolean }

const LOAI: [Loai, string][] = [['van-don', 'Vận đơn'], ['thanh-toan', 'Thanh toán'], ['don-hoc', 'Đơn-học'], ['khac', 'Khác']]
const TEN = Object.fromEntries(LOAI) as Record<Loai, string>
const GIU_HOAN_TAC = 10
/** Ghi chú vừa xoá → giờ hết Hoàn tác (ms); để ngoài component cho khỏi mất khi trang vẽ lại */
const VUA_XOA: Record<number, number> = {}
let nho = { q: '', loai: '' as Loai | '' }

const ten1 = (s: string) => s.split(' · ')[0]
const gio = (iso: string | null) => (iso ? `${fmt(iso)} ${iso.slice(11, 16)}` : '')

function ChonLoai({ v, dat, tat }: { v: Loai; dat: (l: Loai) => void; tat?: boolean }) {
  return (
    <div className="xh">
      {LOAI.map(([k, t]) => <button key={k} type="button" disabled={tat} className={v === k ? 'on' : ''} aria-pressed={v === k} onClick={() => dat(k)}>{t}</button>)}
    </div>
  )
}

function DiaChi({ d }: { d: Don }) {
  const [f, datF] = useState<{ diaChi: string; khuVuc: string } | null>(null)
  const luu = useWrite<{ diaChi: string; khuVuc: string }, { ok: boolean; changed: boolean }>((x) => ({ path: `/don/${d.id}/dia-chi`, method: 'PUT', body: x }),
    { ok: (r) => (r.changed ? `Đã lưu địa chỉ đơn ${d.code}.` : '') })
  if (!f) {
    return (
      <div className="don-dc">
        <span className="lbl" style={{ display: 'inline', marginRight: 6 }}>Địa chỉ</span>
        {d.diaChi || d.khuVuc ? <>{d.diaChi}{d.khuVuc && <span className="meta">{d.diaChi ? ' · ' : ''}{d.khuVuc}</span>}</> : <span className="meta">chưa có</span>}
        {' '}<button className="lk" onClick={() => datF({ diaChi: d.diaChi, khuVuc: d.khuVuc })}>Sửa</button>
        {d.diaChiAt && <span className="meta"> · {ten1(d.diaChiBy)}, {gio(d.diaChiAt)}</span>}
      </div>
    )
  }
  return (
    <form className="soan" style={{ margin: '6px 0' }} onSubmit={(e) => { e.preventDefault(); luu.mutate(f, { onSuccess: () => datF(null) }) }}>
      <div className="fld" style={{ marginBottom: 8 }}>
        <label htmlFor={'dc-' + d.id}>Địa chỉ giao hàng</label>
        <textarea id={'dc-' + d.id} autoFocus rows={2} maxLength={400} value={f.diaChi} onChange={(e) => datF({ ...f, diaChi: e.currentTarget.value })} />
      </div>
      <div className="fld" style={{ marginBottom: 8, maxWidth: 220 }}>
        <label htmlFor={'kv-' + d.id}>Khu vực</label>
        <input id={'kv-' + d.id} maxLength={20} value={f.khuVuc} placeholder="VD: HCM, Nước ngoài" onChange={(e) => datF({ ...f, khuVuc: e.currentTarget.value })} />
      </div>
      <div className="soan-n">
        <button className="btn" disabled={luu.isPending}>Lưu</button>
        <button type="button" className="btn phu" onClick={() => datF(null)}>Quay lại</button>
      </div>
    </form>
  )
}

function DongGhiChu({ g }: { g: GhiChu }) {
  const [sua, datSua] = useState<{ loai: Loai; noiDung: string } | null>(null)
  const [hoi, datHoi] = useState(false)
  const [, datNhip] = useState(0)
  const con = VUA_XOA[g.id] ? Math.ceil((VUA_XOA[g.id] - Date.now()) / 1000) : 0
  useEffect(() => {
    if (con <= 0) return
    const x = setTimeout(() => datNhip((n) => n + 1), 1000)
    return () => clearTimeout(x)
  })
  const luu = useWrite<{ loai: Loai; noiDung: string }, { ok: boolean; changed: boolean }>((x) => ({ path: `/don/ghi-chu/${g.id}`, method: 'PATCH', body: x }),
    { ok: (r) => (r.changed ? 'Đã lưu ghi chú.' : '') })
  const xoa = useWrite<boolean>((hoanTac) => ({ path: `/don/ghi-chu/${g.id}/xoa`, body: { hoanTac } }))
  // Uỷ ban lượt 31: người khác vừa xoá, sửa (409, 404) ⇒ đọc lại danh sách cho thấy đúng hiện trạng.
  // 31b: lỗi khác (mất mạng, máy chủ lỗi) thì giữ khung sửa và chữ vừa gõ, chỉ báo lỗi.
  const qc = useQueryClient()
  const docLai = (e: unknown) => {
    if (!(e instanceof ApiError) || (e.status !== 409 && e.status !== 404)) return
    datSua(null)
    qc.invalidateQueries({ queryKey: ['don'] })
  }
  if (g.xoaAt && con <= 0) return null // nằm trong mục Đã xoá
  if (sua) {
    return (
      <form className="soan" style={{ margin: '6px 0' }} onSubmit={(e) => { e.preventDefault(); luu.mutate(sua, { onSuccess: () => datSua(null), onError: docLai }) }}>
        <ChonLoai v={sua.loai} dat={(loai) => datSua({ ...sua, loai })} />
        <textarea aria-label="Nội dung ghi chú" autoFocus rows={2} maxLength={1000} value={sua.noiDung} style={{ width: '100%', margin: '8px 0' }} onChange={(e) => datSua({ ...sua, noiDung: e.currentTarget.value })} />
        <div className="soan-n">
          <button className="btn" disabled={luu.isPending || !sua.noiDung.trim()}>Lưu</button>
          <button type="button" className="btn phu" onClick={() => datSua(null)}>Quay lại</button>
        </div>
      </form>
    )
  }
  return (
    <li className={g.xoaAt ? 'don-gc da-xoa' : 'don-gc'}>
      <span className={'don-loai l-' + g.loai}>{TEN[g.loai] || g.loai}</span>
      <span className="don-nd">{g.noiDung}</span>
      <span className="meta">
        {ten1(g.by)}, {gio(g.at)}{g.suaAt && <> · sửa: {ten1(g.suaBy || '')}, {gio(g.suaAt)}</>}
      </span>
      {g.xoaAt ? (
        <span className="meta"> · Đã xoá <button className="btn phu sm" disabled={xoa.isPending} onClick={() => xoa.mutate(true, { onSuccess: () => { delete VUA_XOA[g.id] }, onError: docLai })}>Hoàn tác ({con})</button></span>
      ) : hoi ? (
        <span className="don-hoi">
          Xoá ghi chú này? <button className="btn danger sm" disabled={xoa.isPending} onClick={() => xoa.mutate(false, { onSuccess: () => { VUA_XOA[g.id] = Date.now() + GIU_HOAN_TAC * 1000; datHoi(false) }, onError: docLai })}>Xác nhận xoá</button>
          {' '}<button className="btn phu sm" onClick={() => datHoi(false)}>Quay lại</button>
        </span>
      ) : (
        <span className="don-nut">
          <button className="lk" onClick={() => datSua({ loai: g.loai, noiDung: g.noiDung })}>Sửa</button>
          <button className="lk do" onClick={() => datHoi(true)}>Xoá</button>
        </span>
      )}
    </li>
  )
}

function DaXoa({ ds }: { ds: GhiChu[] }) {
  const kp = useWrite<number>((id) => ({ path: `/don/ghi-chu/${id}/xoa`, body: { hoanTac: true } }), { ok: 'Đã khôi phục ghi chú.' })
  const da = ds.filter((g) => g.xoaAt && !(VUA_XOA[g.id] > Date.now()))
  if (!da.length) return null
  return (
    <details className="don-xoa">
      <summary className="meta">Đã xoá {da.length}</summary>
      <ul>
        {da.map((g) => (
          <li key={g.id} className="don-gc da-xoa">
            <span className={'don-loai l-' + g.loai}>{TEN[g.loai] || g.loai}</span>
            <span className="don-nd">{g.noiDung}</span>
            <span className="meta">xoá: {ten1(g.xoaBy || '')}, {gio(g.xoaAt)}</span>
            <button className="lk" disabled={kp.isPending} onClick={() => kp.mutate(g.id)}>Khôi phục</button>
          </li>
        ))}
      </ul>
    </details>
  )
}

function ThemGhiChu({ d, macDinh }: { d: Don; macDinh: Loai }) {
  const [f, datF] = useState<{ loai: Loai; noiDung: string } | null>(null)
  const them = useWrite<{ loai: Loai; noiDung: string }>((x) => ({ path: `/don/${d.id}/ghi-chu`, body: x }), { ok: 'Đã thêm ghi chú.' })
  if (!f) return <button className="lk" onClick={() => datF({ loai: macDinh, noiDung: '' })}>+ Thêm ghi chú</button>
  return (
    <form className="soan" style={{ margin: '6px 0' }} onSubmit={(e) => { e.preventDefault(); them.mutate(f, { onSuccess: () => datF(null) }) }}>
      <ChonLoai v={f.loai} dat={(loai) => datF({ ...f, loai })} />
      <textarea aria-label="Nội dung ghi chú" autoFocus rows={2} maxLength={1000} value={f.noiDung} placeholder="VD: giao sau 17h, gọi trước" style={{ width: '100%', margin: '8px 0' }} onChange={(e) => datF({ ...f, noiDung: e.currentTarget.value })} />
      <div className="soan-n">
        <button className="btn" disabled={them.isPending || !f.noiDung.trim()}>Thêm</button>
        <button type="button" className="btn phu" onClick={() => datF(null)}>Quay lại</button>
      </div>
    </form>
  )
}

function TheDon({ d, loc }: { d: Don; loc: Loai | '' }) {
  const hien = d.ghiChu.filter((g) => !loc || g.loai === loc)
  const an = d.ghiChu.filter((g) => !g.xoaAt && loc && g.loai !== loc).length
  return (
    <div className="don">
      <div className="don-dau">
        <Link to={`/hoc-vien/${d.studentId}`}><b>{d.code}</b></Link>
        <span>{d.fb}</span>
        <span className="meta">{d.regType === 'renewal' ? 'Gia hạn' : 'Mới'} · Gói {d.goi} · {fmt(d.rd)}{d.createdBy && ` · ${ten1(d.createdBy)}`}</span>
        {d.traNot && !d.traNot.traDuAt && <span className="meta" style={{ color: d.traNot.han < homNay() ? 'var(--danger-fg)' : undefined }}>
          Hạn trả nốt <b>{fmtDu(d.traNot.han)}</b> · còn {d.traNot.conLai.toLocaleString('vi-VN')}đ (đã trả {d.traNot.daTra.toLocaleString('vi-VN')}đ)</span>}
        {d.traNot?.traDuAt && <span className="meta">Đã trả đủ {fmtDu(d.traNot.traDuAt)}</span>}
      </div>
      <DiaChi d={d} />
      <ul className="don-ds">{hien.map((g) => <DongGhiChu key={g.id} g={g} />)}</ul>
      {an > 0 && <div className="meta">Còn {an} ghi chú loại khác (bỏ lọc để xem).</div>}
      <div className="don-cuoi"><ThemGhiChu d={d} macDinh={loc || 'van-don'} /><DaXoa ds={hien} /></div>
    </div>
  )
}

export function DonPage() {
  const [o, datO] = useState(nho)
  const doi = (x: Partial<typeof nho>) => datO((cu) => (nho = { ...cu, ...x }))
  const [q] = useDebouncedValue(o.q, 200)
  // ghi chú vừa xoá còn giờ Hoàn tác ⇒ đơn vẫn ở trong lọc; hết giờ thì vẽ lại cho đơn rời lọc
  const [, datNhip] = useState(0)
  const dangGiu = Object.values(VUA_XOA).some((h) => h > Date.now())
  useEffect(() => {
    if (!dangGiu) return
    const x = setTimeout(() => datNhip((n) => n + 1), 1000)
    return () => clearTimeout(x)
  })
  const r = useQuery({ queryKey: ['don', q], queryFn: () => api<DsDon>('/don?q=' + encodeURIComponent(q.trim())), placeholderData: (p) => p })
  if (!r.data) return r.isError ? <p className="meta">Chưa đọc được danh sách đơn.</p> : <Loading />
  const { ds, conNua } = r.data
  const co = (d: Don, l: Loai) => d.ghiChu.some((g) => g.loai === l && (!g.xoaAt || VUA_XOA[g.id] > Date.now()))
  const dem = (l: Loai) => ds.filter((d) => co(d, l)).length
  const thay = o.loai ? ds.filter((d) => co(d, o.loai as Loai)) : ds
  return (
    <>
      <div className="sum">
        <button className="chip" aria-pressed={!o.loai} onClick={() => doi({ loai: '' })}>Tất cả <b>{ds.length}</b></button>
        {LOAI.map(([k, t]) => <button key={k} className="chip" aria-pressed={o.loai === k} onClick={() => doi({ loai: k })}>{t} <b>{dem(k)}</b></button>)}
      </div>
      <div className="fld" style={{ maxWidth: 420, margin: '10px 0' }}>
        <input aria-label="Tìm đơn" value={o.q} placeholder="Tìm mã khoá, tên Facebook, Gmail, SĐT" onChange={(e) => doi({ q: e.currentTarget.value })} />
      </div>
      {!thay.length && <p className="meta">{o.q.trim() ? 'Không tìm thấy đơn khớp.' : o.loai ? `Không có đơn nào có ghi chú ${TEN[o.loai]}.` : 'Chưa có đơn nào tạo trên web.'}</p>}
      {thay.map((d) => <TheDon key={d.id} d={d} loc={o.loai} />)}
      {conNua && <p className="meta">Đang hiện 300 đơn mới nhất. Gõ tìm để thấy đơn cũ hơn.</p>}
    </>
  )
}
