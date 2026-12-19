// Tab Sản phẩm & giá (quản lý). Thầy 14/12: giá, sách, combo không viết cứng trong mã, quản lý tự sửa ở đây;
// khi có giao diện giám đốc thì chuyển trang này sang đó. Máy chủ: backend/app/ho_so/san_pham.py. Phiếu chốt của Sales đọc từ đây.
// 15/12 thầy: tạo hồ sơ chỉ còn các món (Tự học, Sửa bài, Đồng hành); gói ngừng bán = nghỉ hưu, khoá cũ vẫn chạy như cũ.
import { useState, type ReactNode } from 'react'
import { useCauHinhChuyen, useMeta, useProducts, useWrite } from '../api'
import { CaiDatChuyen } from '../features/ChuyenHoSo'
import type { Product, ProductKind } from '../types'
import { bao } from '../../core/components/GocUi'
import { fmtTime } from '../../core/lib/format'
import { ChinhSachTraNot } from '../features/TraNot'

interface Nhap { id?: number; kind: ProductKind; name: string; package: string; price: string; bookPrice: string; books: number[]; active: boolean; tagDH: boolean }

const so = (t: string) => Number(t.replace(/\D/g, '')) || 0
const gon = (t: string) => (t.replace(/\D/g, '') ? so(t).toLocaleString('vi-VN') : '') // thầy 15/12: 1.700.000đ
const tien = (n: number | null) => (n === null ? <span className="meta">chưa có giá</span> : <b>{n.toLocaleString('vi-VN')}đ</b>)
const hoaRa = (p: Product): Nhap => ({ id: p.id, kind: p.kind, name: p.name, package: p.package || '', price: p.price === null ? '' : gon(String(p.price)), bookPrice: p.bookPrice ? gon(String(p.bookPrice)) : '', books: p.books, active: p.active, tagDH: p.tagDH })
const guiDi = (f: Nhap) => ({ id: f.id, kind: f.kind, name: f.name, package: f.package || null, price: f.price === '' ? null : so(f.price), bookPrice: f.kind === 'combo' ? so(f.bookPrice) : null, books: f.books, active: f.active, tagDH: f.tagDH })

const OTien = ({ id, nhan, v, dat }: { id: string; nhan: string; v: string; dat: (v: string) => void }) => (
  <div className="fld"><label htmlFor={id}>{nhan}</label><input id={id} inputMode="numeric" value={v} placeholder="VD: 1.000.000" onChange={(e) => dat(gon(e.currentTarget.value))} /></div>
)

export function ProductsPage() {
  const q = useProducts()
  const cfg = useCauHinhChuyen().data
  const goiLuat = useMeta()?.packages || []
  /** Món đang sửa hoặc đang thêm (không có id) */
  const [f, datF] = useState<Nhap | null>(null)
  const luu = useWrite<Nhap, { ok: boolean; changed: boolean }>((x) => ({ path: '/san-pham', body: guiDi(x) }))
  if (!q.data) return <p className="meta">{q.isError ? 'Chưa đọc được bảng giá.' : 'Đang tải…'}</p>
  const { items, history } = q.data
  // 19/12 (BÍ THƯ): ô Gói của combo chọn theo gói đang bán. Combo lưu mã gói tính ngày: 20W chính là Sửa bài.
  const goiBan = q.data.goiBan || goiLuat.map((g) => ({ ma: g.code, ten: null }))
  const tenGoi = (g: string | null) => { const x = goiBan.find((y) => y.ma === g); return x?.ten || g || '?' }
  const loai = (k: ProductKind) => items.filter((p) => p.kind === k)
  const sach = loai('sach')
  const tenSach = (ids: number[]) => ids.map((i) => sach.find((s) => s.id === i)?.name).filter(Boolean).join(' + ') || 'không sách'
  const tuan = (g: string | null) => goiLuat.find((x) => x.code === g)?.weeks
  const sua = (p: Partial<Nhap>) => datF((o) => o && { ...o, ...p })
  const ghi = (x: Nhap, cau: string) => luu.mutate(x, { onSuccess: (r) => { if (r.changed) bao(cau); datF(null) } })
  const them = (kind: ProductKind) => datF({ kind, name: '', package: kind === 'mon' ? '' : kind === 'combo' ? goiBan[0]?.ma || '' : goiLuat[0]?.code || '', price: '', bookPrice: '', books: [], active: true, tagDH: false })

  const bieuMau = f && (
    <form onSubmit={(e) => { e.preventDefault(); ghi(f, 'Đã lưu. Phiếu chốt mở sau đây dùng giá mới.') }} style={{ maxWidth: 560, padding: '6px 0' }}>
      {f.kind !== 'goi' && <div className="fld"><label htmlFor="sp-ten">Tên</label><input id="sp-ten" autoFocus maxLength={60} value={f.name} onChange={(e) => sua({ name: e.currentTarget.value })} /></div>}
      {f.kind === 'combo' && (
        <>
          <div className="fld"><span className="lbl">Gói</span><div className="xh">
            {goiBan.map((g) => <button key={g.ma} type="button" className={f.package === g.ma ? 'on' : ''} aria-pressed={f.package === g.ma} title={g.ten ? `Tính ngày theo ${g.ma}` : undefined} onClick={() => sua({ package: g.ma })}>{g.ten || g.ma}</button>)}
            {f.package && !goiBan.some((g) => g.ma === f.package) && <button type="button" className="on" aria-pressed="true" title="Gói đã lưu trước đây, nay không còn bán">{f.package} · không còn bán</button>}
          </div></div>
          <div className="fld"><span className="lbl">Sách kèm</span><div className="xh">{sach.filter((s) => s.active || f.books.includes(s.id)).map((s) => {
            const co = f.books.includes(s.id)
            return <button key={s.id} type="button" className={co ? 'on' : ''} aria-pressed={co} onClick={() => sua({ books: co ? f.books.filter((i) => i !== s.id) : [...f.books, s.id] })}>{co ? '✓ ' : ''}{s.name}</button>
          })}</div></div>
        </>
      )}
      {f.kind === 'mon' && (
        <>
          <div className="fld"><span className="lbl">Tính ngày theo</span><div className="xh">{[{ code: '' }, ...goiLuat].map((g) => (
            <button key={g.code} type="button" className={f.package === g.code ? 'on' : ''} aria-pressed={f.package === g.code} onClick={() => sua({ package: g.code })}>{g.code ? `${g.code} · ${tuan(g.code)} tuần` : 'Chưa chọn'}</button>
          ))}</div></div>
          <label className="xh" style={{ marginBottom: 12 }}><input type="checkbox" checked={f.tagDH} onChange={(e) => sua({ tagDH: e.currentTarget.checked })} /> Gắn tag Đồng hành</label>
        </>
      )}
      {f.kind === 'combo' ? (
        <>
          <div className="two"><OTien id="sp-gia" nhan="Học phí" v={f.price} dat={(price) => sua({ price })} /><OTien id="sp-sach" nhan="Tiền sách" v={f.bookPrice} dat={(bookPrice) => sua({ bookPrice })} /></div>
          <p style={{ margin: '0 0 12px' }}>Tổng: <b>{(so(f.price) + so(f.bookPrice)).toLocaleString('vi-VN')}đ</b></p>
        </>
      ) : <OTien id="sp-gia" nhan="Giá" v={f.price} dat={(price) => sua({ price })} />}
      <button className="btn" disabled={luu.isPending}>Lưu</button>{' '}
      <button type="button" className="btn phu" onClick={() => datF(null)}>Quay lại</button>
    </form>
  )

  const bang = (kind: ProductKind, ten: string, dau: string[], o: (p: Product) => ReactNode[], nutThem?: string, tat = 'Ngừng bán', chu?: string) => (
    <section className="nhom">
      <div className="mhead" style={{ marginBottom: 6 }}><h2 title={chu}>{ten}</h2>{nutThem && <button className="btn phu sm" onClick={() => them(kind)}>{nutThem}</button>}</div>
      <div className="card" style={{ overflowX: 'auto' }}>
        {f?.kind === kind && !f.id && bieuMau}
        {loai(kind).length ? (
          <table className="dot">
            <thead><tr>{dau.map((d) => <th key={d}>{d}</th>)}<th /></tr></thead>
            <tbody>{loai(kind).map((p) => f?.id === p.id ? (
              <tr key={p.id}><td colSpan={dau.length + 1}>{kind === 'goi' && <b>{p.name}</b>}{bieuMau}</td></tr>
            ) : (
              <tr key={p.id}>
                {o(p).map((x, i) => <td key={i} style={p.active ? undefined : { opacity: 0.5 }}>{x}{i === 0 && !p.active && (kind === 'goi' ? ' · nghỉ hưu' : ' · ngừng bán')}{i === 0 && p.warning && <div className="canh" style={{ margin: '6px 0 0' }}>{p.warning}</div>}</td>)}
                <td style={{ whiteSpace: 'nowrap', textAlign: 'right' }}>
                  <button className="lk" aria-label={`Sửa ${p.name}`} onClick={() => datF(hoaRa(p))}>Sửa</button> · <button className="lk" disabled={luu.isPending} aria-label={`${p.active ? tat : 'Bán lại'} ${p.name}`}
                    onClick={() => ghi({ ...hoaRa(p), active: !p.active }, p.active ? `Đã ${tat.toLowerCase()} ${p.name}.` : `Đã bán lại ${p.name}.`)}>{p.active ? tat : 'Bán lại'}</button>
                </td>
              </tr>
            ))}</tbody>
          </table>
        ) : !(f?.kind === kind) && <p className="meta" style={{ margin: 0 }}>Chưa có.</p>}
      </div>
    </section>
  )

  return (
    <>
      {bang('mon', 'Gói bán khi tạo hồ sơ', ['Gói', 'Tính ngày theo', 'Giá'],
        (p) => [<><b>{p.name}</b>{p.tagDH && <span className="meta"> · gắn tag Đồng hành</span>}</>, p.package ? `${p.package} · ${tuan(p.package) ?? '?'} tuần` : <span className="meta">chưa chọn</span>, tien(p.price)],
        '+ Thêm gói', 'Ngừng bán', 'Gói chưa chọn cách tính ngày thì Sales chưa chọn được.')}
      {bang('goi', 'Cách tính ngày (cả gói cũ)', ['Mã', 'Thời lượng', 'Giá'], (p) => [<b>{p.name}</b>, `${tuan(p.package) ?? '?'} tuần`, tien(p.price)],
        undefined, 'Cho nghỉ hưu', 'Gói nghỉ hưu không bán mới, khoá cũ vẫn chạy như cũ.')}
      {bang('sach', 'Sách & học liệu', ['Tên', 'Giá'], (p) => [<b>{p.name}</b>, tien(p.price)], '+ Thêm sách')}
      {bang('combo', 'Combo', ['Tên', 'Gồm', 'Học phí', 'Tiền sách', 'Tổng'], (p) => [<b>{p.name}</b>, `${tenGoi(p.package)} + ${tenSach(p.books)}`, tien(p.price), tien(p.bookPrice ?? 0), tien((p.price || 0) + (p.bookPrice || 0))], '+ Thêm combo')}
      {/* 19/12 thầy duyệt Chuyển hồ sơ: điều kiện và phí do Quản lý cài (mặc định không chặn, 0đ) */}
      {cfg && <CaiDatChuyen cfg={cfg} />}
      <ChinhSachTraNot />
      {!!history.length && (
        <details className="nhom"><summary className="lbl" style={{ cursor: 'pointer' }}>Lịch sử sửa</summary>
          <div className="list">{history.map((x, i) => <div key={i} className="row" style={{ gridTemplateColumns: '1fr auto' }}><div>{x.text}</div><div className="meta">{x.by} · {fmtTime(Date.parse(x.at))}</div></div>)}</div>
        </details>
      )}
    </>
  )
}
