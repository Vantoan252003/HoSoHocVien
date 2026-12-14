// Mảnh dùng chung của bốn trang Giám đốc: số tiền, ô số, so sánh, bảng xếp hạng, mục Cần để mắt.
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { fmt } from '../core/lib/format'
import { khoang, phanTram, so, tien, tienDu } from './so'
import type { Cap, Dong, MucMat, TinhTrang, Tong } from './types'

export const Tien = ({ v }: { v: number }) => <span title={tienDu(v)}>{tien(v)}</span>

/** ▲ 91% so 1–13/12/2025 (737 triệu) */
export function Lech({ nay, cu, moc, hien = tien, du = tienDu }: { nay: number; cu: number | undefined; moc: string; hien?: (n: number) => string; du?: (n: number) => string }) {
  if (cu === undefined) return null
  const p = cu ? Math.round((100 * (nay - cu)) / cu) : null
  return (
    <div className="gd-lech">
      {p === null ? null : <b className={p > 0 ? 'len' : p < 0 ? 'xuong' : ''}>{p > 0 ? '▲' : p < 0 ? '▼' : '='} {so(Math.abs(p))}%</b>}
      <span title={du(cu)}> so {moc && moc + ': '}{hien(cu)}</span>
    </div>
  )
}

/** So với kỳ trước và cùng kỳ năm trước, luôn ghi rõ khoảng ngày đem so */
export const SoKy = ({ nay, cu, lay = (x) => x.tong[1] }: { nay: Tong; cu?: Tong; lay?: (x: Tong) => number }) =>
  cu ? <Lech nay={lay(nay)} cu={lay(cu)} moc={khoang(cu.tu, cu.den)} /> : null

export function O({ ten, gt, phu, children }: { ten: ReactNode; gt: ReactNode; phu?: ReactNode; children?: ReactNode }) {
  return (
    <section className="card gd-o">
      <div className="gd-o-t">{ten}</div>
      <div className="gd-o-s">{gt}{phu && <small>{phu}</small>}</div>
      {children}
    </section>
  )
}

/** Dòng "Số tới ngày…"; lượt đọc sheet mới nhất hỏng thì nói rõ đang dùng số cũ */
export function SoToi({ t }: { t: TinhTrang }) {
  if (!t.toi) return <p className="canh">Chưa có số doanh thu{t.loi ? `: ${t.loi}` : '. Máy gộp số trong vòng 15 phút sau khi tải sheet Sales.'}</p>
  return (
    <>
      <span className="meta">Doanh thu tới hết {fmt(t.toi)}</span>
      {t.loi && <p className="canh" style={{ flexBasis: '100%', margin: 0 }}>Lượt đọc sheet mới nhất bị hỏng ({t.loi}), đang dùng số cũ.</p>}
    </>
  )
}

/** Bảng xếp hạng: thanh cùng một màu theo số tiền, kèm số đơn và cùng kỳ năm trước */
export function XepHang({ ds, toiDa = 8 }: { ds: Dong[]; toiDa?: number }) {
  const co = ds.filter((d) => d.nay[0] > 0 || (d.namTruoc?.[0] ?? 0) > 0)
  const dau = co.slice(0, toiDa)
  const duoi = co.slice(toiDa)
  const cong = (f: (d: Dong) => Cap | null) => duoi.reduce<Cap>((a, d) => [a[0] + (f(d)?.[0] ?? 0), a[1] + (f(d)?.[1] ?? 0)], [0, 0])
  if (duoi.length) dau.push({ ten: `${duoi.length} mục khác`, nay: cong((d) => d.nay), namTruoc: duoi[0].namTruoc && cong((d) => d.namTruoc) })
  const max = Math.max(1, ...dau.map((d) => d.nay[1]))
  const tong = co.reduce((a, d) => a + d.nay[1], 0)
  const coCu = dau.some((d) => d.namTruoc)
  if (!dau.length) return <p className="meta">Không có đơn nào trong kỳ.</p>
  return (
    <table className="dot gd-xh">
      <thead><tr><th /><th className="so">Tiền</th><th className="so">%</th><th className="so">Đơn</th>{coCu && <th className="so gd-rong">Năm trước</th>}</tr></thead>
      <tbody>{dau.map((d) => (
        <tr key={d.ten}>
          <td><div>{d.ten}</div><div className="gd-thanh"><i className={d.ten === 'Chưa ghi' ? 'xam' : undefined} style={{ width: `${(100 * d.nay[1]) / max}%` }} /></div></td>
          <td className="so"><Tien v={d.nay[1]} /></td>
          <td className="so">{phanTram(d.nay[1], tong)}</td>
          <td className="so">{so(d.nay[0])}</td>
          {coCu && <td className="so gd-rong meta">{d.namTruoc?.[0] ? <Tien v={d.namTruoc[1]} /> : '—'}</td>}
        </tr>
      ))}</tbody>
    </table>
  )
}

export function DeMat({ ds, con = 0 }: { ds: MucMat[]; con?: number }) {
  if (!ds.length) return <p className="meta">Không có gì vượt ngưỡng.</p>
  return (
    <div className="mg-ds">
      {ds.map((x) => (
        <Link key={x.ma} className="mg gd-mat" to={'/giam-doc/danh-sach/' + x.ma}>
          <b className="gd-mat-n">{so(x.n)}</b>
          <span className="mg-t"><span>{x.ten}</span>{x.phu && <small className="meta">{x.phu}</small>}</span>
          <span aria-hidden="true" className="meta">›</span>
        </Link>
      ))}
      {con > 0 && <Link className="lk" style={{ paddingTop: 8 }} to="/giam-doc/kiem-soat">Còn {con} mục nữa ở Kiểm soát</Link>}
    </div>
  )
}

export function Tai({ loi }: { loi?: Error | null }) {
  return loi ? <p className="chan">{loi.message}</p> : <p className="meta">Đang tải…</p>
}
