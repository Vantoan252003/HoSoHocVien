// Doanh thu theo tháng / quý / năm: một hàng chọn kỳ ở trên, mọi số bên dưới theo kỳ đó (trừ Black Friday, luôn là đợt gần nhất).
import { useState } from 'react'
import dayjs from 'dayjs'
import { useDoanhThu } from '../api'
import { BieuDoCot } from '../BieuDoCot'
import { Lech, SoKy, SoToi, Tai, Tien, XepHang } from '../manh'
import { MANG, MAU_NAY, MAU_SO, khoang, so, tien } from '../so'
import type { Cap, DoanhThu, Dong, Ky } from '../types'

const KY: [Ky, string][] = [['thang', 'Tháng'], ['quy', 'Quý'], ['nam', 'Năm']]
const NHOM_TK = { congTy: 'Tài khoản công ty', caNhan: 'Tài khoản cá nhân', khac: 'Cách khác (ví, tiền mặt…)' }
const nhan = (ky: Ky, ma: string) => {
  const [y, m] = ma.split('-').map(Number)
  return ky === 'nam' ? String(y) : (ky === 'quy' ? `Q${(m + 2) / 3}` : `${m}`) + `/${String(y).slice(2)}`
}

function TaiKhoan({ ds }: { ds: Dong[] }) {
  const [tung, datTung] = useState(false)
  const cong = (a: Cap, b: Cap | null): Cap => [a[0] + (b?.[0] ?? 0), a[1] + (b?.[1] ?? 0)]
  const nhom = (Object.keys(NHOM_TK) as (keyof typeof NHOM_TK)[]).map((k): Dong => {
    const x = ds.filter((d) => d.loai === k)
    return { ten: NHOM_TK[k], nay: x.reduce<Cap>((a, d) => cong(a, d.nay), [0, 0]), namTruoc: ds.some((d) => d.namTruoc) ? x.reduce<Cap>((a, d) => cong(a, d.namTruoc), [0, 0]) : null }
  })
  return (
    <section className="card">
      <h3>Tiền vào tài khoản nào <button type="button" className="lk" style={{ marginLeft: 'auto' }} onClick={() => datTung(!tung)}>{tung ? 'Gộp lại' : 'Từng tài khoản'}</button></h3>
      <XepHang ds={tung ? ds : nhom} toiDa={12} />
    </section>
  )
}

function BlackFriday({ b }: { b: NonNullable<DoanhThu['blackFriday']> }) {
  const { nay, namTruoc: cu } = b
  const sau = b.coNgay - b.soNgayDot
  const ngay = (i: number) => dayjs(b.tu).add(i, 'day')
  const dotDo = Math.min(b.coNgay, b.soNgayDot)
  return (
    <section className="card">
      <h3>Black Friday {nay.nam} so {cu.nam}</h3>
      <div className="gd-cap" style={{ marginBottom: 8 }}>
        <div>
          <div className="gd-o-t">Trong đợt, {ngay(0).format('D/M')}–{ngay(dotDo - 1).format('D/M')}</div>
          <div className="gd-o-s"><Tien v={nay.dot[1]} /><small>{so(nay.dot[0])} đơn</small></div>
          <Lech nay={nay.dot[1]} cu={cu.dot[1]} moc={String(cu.nam)} />
        </div>
        {nay.sau && cu.sau && (
          <div>
            <div className="gd-o-t">{sau} ngày sau đợt, {ngay(b.soNgayDot).format('D/M')}–{ngay(b.coNgay - 1).format('D/M')}</div>
            <div className="gd-o-s"><Tien v={nay.sau[1]} /><small>{so(nay.sau[0])} đơn</small></div>
            <Lech nay={nay.sau[1]} cu={cu.sau[1]} moc={String(cu.nam)} />
          </div>
        )}
      </div>
      <BieuDoCot
        ten={`Doanh thu từng ngày quanh Black Friday ${nay.nam} và ${cu.nam}`} hien={tien} cao={200}
        ds={nay.ngay.map((n, i) => ({
          ten: `Ngày ${ngay(i).format('D/M')}`, nhan: ngay(i).format('D/M'), ghi: i >= b.soNgayDot ? 'sau đợt' : undefined,
          cot: [{ doan: [{ ten: `Năm ${cu.nam}`, v: cu.ngay[i][1], mau: MAU_SO }] }, { doan: [{ ten: `Năm ${nay.nam}`, v: n[1], mau: MAU_NAY }] }],
        }))}
      />
    </section>
  )
}

export function DoanhThuPage() {
  const [ky, datKy] = useState<Ky>('thang')
  const [ma, datMa] = useState<string | null>(null)
  const { data: d, error, isPlaceholderData: dangDoi } = useDoanhThu(ky, ma)
  if (!d) return <Tai loi={error} />
  const { soSanh: s, chia: c, chuoi } = d
  return (
    <div className="gd">
      <div className="gd-dau">
        <div className="seg" role="group" aria-label="Kỳ">
          {KY.map(([k, t]) => <button key={k} type="button" className={ky === k ? 'on' : ''} onClick={() => { datKy(k); datMa(null) }}>{t}</button>)}
        </div>
        {chuoi && (
          <select aria-label="Chọn kỳ" value={d.ma ?? ''} onChange={(e) => datMa(e.currentTarget.value)}>
            {[...chuoi].reverse().map((x) => <option key={x.ma} value={x.ma}>{x.ten}</option>)}
          </select>
        )}
        <SoToi t={d.so} />
      </div>
      {s && c && chuoi && (
        <div className={'gd' + (dangDoi ? ' gd-mo' : '')}>
          <div className="gd-hang">
            <section className="card gd-o chinh">
              <div className="gd-o-t">{s.ten}{!s.tron && ` · ${khoang(s.nay.tu, s.nay.den)}`}</div>
              <div className="gd-o-s"><Tien v={s.nay.tong[1]} /><small>{so(s.nay.tong[0])} đơn</small></div>
              <SoKy nay={s.nay} cu={s.namTruoc} />
              <SoKy nay={s.nay} cu={s.truoc} />
            </section>
            {MANG.map((m) => (
              <section key={m.k} className="card gd-o">
                <div className="gd-o-t">{m.ten}</div>
                <div className="gd-o-s"><Tien v={s.nay.mang[m.k][1]} /><small>{so(s.nay.mang[m.k][0])} đơn</small></div>
                {s.namTruoc && <Lech nay={s.nay.mang[m.k][1]} cu={s.namTruoc.mang[m.k][1]} moc="cùng kỳ năm trước" />}
              </section>
            ))}
          </div>
          <section className="card">
            <h3>{{ thang: '24 tháng gần nhất', quy: 'Theo quý', nam: 'Theo năm' }[ky]} <span className="meta">bấm một cột để xem kỳ đó</span></h3>
            <BieuDoCot
              ten="Doanh thu theo kỳ, chia Online, Video call, Sách" hien={tien} chon={d.ma} onChon={datMa}
              ds={chuoi.map((x) => ({ ma: x.ma, ten: x.ten, nhan: nhan(ky, x.ma), ghi: x.do ? 'chưa trọn kỳ' : undefined, cot: [{ nhat: x.do, doan: MANG.map((m) => ({ ten: m.ten, v: x.mang[m.k][1], mau: m.mau })) }] }))}
            />
          </section>
          <section className="card">
            <h3>Khách mới và khách quay lại <span className="meta">Online và Video call</span></h3>
            <div className="gd-cuon"><table className="dot">
              <thead><tr><th /><th className="so">Tiền</th><th className="so">Đơn</th><th className="so">Mỗi đơn</th>{s.namTruoc && <><th className="so gd-rong">Tiền năm trước</th><th className="so gd-rong">Đơn năm trước</th><th className="so gd-rong">Mỗi đơn năm trước</th></>}</tr></thead>
              <tbody>{([['Khách mới', 'moi'], ['Khách quay lại', 'lai']] as const).map(([ten, k]) => {
                const o = (x: Cap, rong = '') => <><td className={'so' + rong}><Tien v={x[1]} /></td><td className={'so' + rong}>{so(x[0])}</td><td className={'so' + rong}>{x[0] ? <Tien v={x[1] / x[0]} /> : '—'}</td></>
                return <tr key={k}><td>{ten}</td>{o(s.nay.loai[k])}{s.namTruoc && o(s.namTruoc.loai[k], ' gd-rong meta')}</tr>
              })}</tbody>
            </table></div>
          </section>
          <div className="gd-doi">
            <section className="card"><h3>Theo kênh</h3><XepHang ds={c.kenh} /></section>
            <section className="card"><h3>Theo người chốt</h3><XepHang ds={c.ai} /></section>
            <section className="card"><h3>Theo khu vực</h3><XepHang ds={c.khuVuc} /></section>
            <section className="card"><h3>Online theo gói</h3><XepHang ds={c.goi} /></section>
            <section className="card"><h3>Video call theo giáo viên</h3><XepHang ds={c.gv} toiDa={9} /></section>
            <div className="gd"><section className="card"><h3>Video call theo số buổi</h3><XepHang ds={c.buoi} toiDa={5} /></section><TaiKhoan ds={c.tk} /></div>
          </div>
          {d.blackFriday && <BlackFriday b={d.blackFriday} />}
          <p className="gd-ghi">Doanh thu = tiền các đơn đã chốt, theo ngày chốt, gồm cả tiền sách. Không phải lợi nhuận, không phải sổ kế toán.<br />Chưa có: tiền quảng cáo (sheet dừng ở 12/2021), chi phí giáo viên mới nhất.</p>
        </div>
      )}
    </div>
  )
}
