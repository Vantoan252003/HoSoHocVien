// Toàn cảnh: mở ra thấy ngay tháng này, năm nay, học viên, và việc cần để mắt.
import { fmt, fmtS } from '../../core/lib/format'
import { useToanCanh } from '../api'
import { BieuDoCot } from '../BieuDoCot'
import { DeMat, Lech, O, SoKy, SoToi, Tai, Tien } from '../manh'
import { MAU_NAY, MAU_SO, khoang, phanTram, so, tien } from '../so'

export function ToanCanhPage() {
  const { data: d, error } = useToanCanh()
  if (!d) return <Tai loi={error} />
  const { doanhThu: dt, hocVien: hv } = d
  const th = dt?.thang
  const soDon = { hien: so, du: so }
  return (
    <div className="gd">
      <div className="gd-dau"><SoToi t={d.so} /><span className="meta">Học viên tới hôm nay {fmt(d.homNay)}</span></div>
      <div className="gd-hang">
        {dt && th && <>
          <section className="card gd-o chinh">
            <div className="gd-o-t">Doanh thu {th.ten.toLowerCase()}</div>
            <div className="gd-o-s"><Tien v={th.nay.tong[1]} /></div>
            <SoKy nay={th.nay} cu={th.namTruoc} />
            <SoKy nay={th.nay} cu={th.truoc} />
          </section>
          <section className="card gd-o chinh">
            <div className="gd-o-t">Doanh thu {dt.nam.ten.toLowerCase()}</div>
            <div className="gd-o-s"><Tien v={dt.nam.nay.tong[1]} /></div>
            <SoKy nay={dt.nam.nay} cu={dt.nam.namTruoc} />
          </section>
          <section className="card gd-o">
            <div className="gd-o-t">Đơn trong tháng{th.namTruoc && `, so ${khoang(th.namTruoc.tu, th.namTruoc.den)}`}</div>
            <div className="gd-cap deu">
              {([['khách mới', 'moi'], ['khách quay lại', 'lai']] as const).map(([ten, k]) => (
                <div key={k}>
                  <div className="gd-o-s">{so(th.nay.loai[k][0])}</div>
                  <div className="gd-o-t">{ten}</div>
                  {th.namTruoc && <Lech nay={th.nay.loai[k][0]} cu={th.namTruoc.loai[k][0]} moc="" {...soDon} />}
                </div>
              ))}
            </div>
          </section>
        </>}
        <O ten="Học viên" gt={so(hv.dangHoc)} phu={`đang học · ${so(hv.baoLuu)} bảo lưu`}>
          <div className="gd-lech">{hv.sapHet.ngay} ngày tới hết hạn <b>{so(hv.sapHet.tong)}</b>, đã gia hạn <b>{so(hv.sapHet.giaHan)}</b> ({phanTram(hv.sapHet.giaHan, hv.sapHet.tong)}%)</div>
        </O>
      </div>
      <div className="gd-hai">
        {dt && (
          <section className="card">
            <h3>Doanh thu theo tháng</h3>
            <BieuDoCot
              ten={`Doanh thu theo tháng, năm ${dt.theoThang.namNay.nam} và ${dt.theoThang.namTruoc.nam}`}
              hien={tien}
              ds={dt.theoThang.namNay.thang.map((nay, i) => {
                const cu = dt.theoThang.namTruoc.thang[i]
                const dangChay = dt.theoThang.namNay.do === i + 1
                return {
                  ten: `Tháng ${i + 1}`, nhan: `T${i + 1}`, ghi: dangChay ? `(${dt.theoThang.namNay.nam} tới ${fmtS(th!.nay.den)})` : undefined,
                  cot: [
                    { doan: cu ? [{ ten: `Năm ${dt.theoThang.namTruoc.nam}`, v: cu[1], mau: MAU_SO }] : [] },
                    { doan: nay ? [{ ten: `Năm ${dt.theoThang.namNay.nam}`, v: nay[1], mau: MAU_NAY }] : [], nhat: dangChay },
                  ],
                }
              })}
            />
          </section>
        )}
        <section className="card"><h3>Cần để mắt</h3><DeMat ds={d.deMat} con={d.deMatCon} /></section>
      </div>
      {dt && <p className="gd-ghi">Doanh thu = tiền các đơn đã chốt, theo ngày chốt, gồm cả tiền sách. Không phải lợi nhuận.</p>}
    </div>
  )
}
