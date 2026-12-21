// Biểu đồ cột tự vẽ bằng SVG: mỗi mốc một nhóm cột (đứng cạnh nhau), mỗi cột một hay nhiều đoạn (chồng lên nhau).
// Rê chuột, chạm, hoặc phím ← → để xem số; "Bảng số" hiện cùng số liệu dạng bảng.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { vach } from './so'

export interface Doan { ten: string; v: number; mau: string }
/** nhat: cột của kỳ chưa trọn (vẽ nhạt) */
export interface NhomCot { ten: string; nhan: string; cot: { doan: Doan[]; nhat?: boolean }[]; ghi?: string; ma?: string }

const LE = { tren: 12, duoi: 24, trai: 66, phai: 4 }
const HO = 2 // khoảng hở giữa các đoạn, các cột
const BO = 4 // bo góc đầu cột

/** Đoạn trên cùng bo hai góc trên, chân luôn vuông */
const hinh = (x: number, y: number, r: number, c: number, bo: boolean) => {
  const b = bo ? Math.min(BO, r / 2, c) : 0
  return `M${x},${y + c}V${y + b}q0,${-b} ${b},${-b}H${x + r - b}q${b},0 ${b},${b}V${y + c}Z`
}

export function BieuDoCot({ ds, ten, hien, truc = hien, cao = 230, chon, onChon }: {
  ds: NhomCot[]
  /** Tên biểu đồ cho máy đọc màn hình */
  ten: string
  hien: (v: number) => string
  truc?: (v: number) => string
  cao?: number
  chon?: string | null
  onChon?: (ma: string) => void
}) {
  const khung = useRef<HTMLDivElement>(null)
  const [rong, datRong] = useState(0)
  const [i, datI] = useState<number | null>(null)
  const [bang, datBang] = useState(false)
  useEffect(() => {
    const el = khung.current
    if (!el) return
    const do_ = new ResizeObserver(() => datRong(el.clientWidth))
    do_.observe(el)
    return () => do_.disconnect()
  }, [bang])

  const chuoi = new Map<string, string>()
  ds.forEach((n) => n.cot.forEach((c) => c.doan.forEach((d) => { if (!chuoi.has(d.ten)) chuoi.set(d.ten, d.mau) })))
  const chuThich = [...chuoi]
  const nhieuDoan = ds.some((n) => n.cot.some((c) => c.doan.length > 1))
  const tong = (c: { doan: Doan[] }) => c.doan.reduce((a, d) => a + d.v, 0)
  const moc = vach(Math.max(0, ...ds.flatMap((n) => n.cot.map(tong))))
  const dinh = moc[moc.length - 1]
  const trong = cao - LE.tren - LE.duoi
  const y = (v: number) => LE.tren + trong * (1 - v / dinh)
  const bang1 = ds.length ? (rong - LE.trai - LE.phai) / ds.length : 0
  const soCot = Math.max(1, ...ds.map((n) => n.cot.length))
  const rCot = Math.max(2, Math.min(24, (bang1 * 0.72 - HO * (soCot - 1)) / soCot))
  const dai = Math.max(0, ...ds.map((n) => n.nhan.length)) * 6.6 + 8
  const cach = Math.max(1, Math.ceil(dai / Math.max(bang1, 1)))
  const n = i === null ? null : ds[i]

  const phim = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      const b = e.key === 'ArrowRight' ? 1 : -1
      datI((k) => Math.min(ds.length - 1, Math.max(0, k === null ? ds.length - 1 : k + b)))
    } else if (e.key === 'Enter' && n?.ma) onChon?.(n.ma)
    else if (e.key === 'Escape') datI(null)
  }

  return (
    <div className="gd-bd">
      <div className="gd-ct">
        {chuThich.length > 1 && chuThich.map(([t, m]) => <span key={t}><i style={{ background: m }} />{t}</span>)}
        {!bang && ds.some((n) => n.cot.some((c) => c.nhat)) && <span className="meta">cột nhạt: chưa trọn kỳ</span>}
        <button type="button" className="lk" aria-pressed={bang} onClick={() => datBang(!bang)}>{bang ? 'Biểu đồ' : 'Bảng số'}</button>
      </div>
      {bang ? (
        <div className="gd-cuon">
          <table className="dot">
            <thead><tr><th />{chuThich.map(([t]) => <th key={t} className="so">{t}</th>)}{nhieuDoan && <th className="so">Tổng</th>}</tr></thead>
            <tbody>{ds.map((g, k) => {
              const o = new Map(g.cot.flatMap((c) => c.doan.map((d) => [d.ten, d.v] as const)))
              return (
                <tr key={k}><td>{g.ten}{g.ghi && <span className="meta"> {g.ghi}</span>}</td>
                  {chuThich.map(([t]) => <td key={t} className="so">{o.has(t) ? hien(o.get(t)!) : '—'}</td>)}
                  {nhieuDoan && <td className="so"><b>{hien([...o.values()].reduce((a, b) => a + b, 0))}</b></td>}
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      ) : (
        <div ref={khung} className="gd-khung" style={{ height: cao }} onPointerLeave={() => datI(null)}>
          {rong > 0 && (
            <svg width={rong} height={cao} role="img" aria-label={ten + '. Phím trái phải để xem từng mốc.'} tabIndex={0} onKeyDown={phim} onBlur={() => datI(null)}>
              {moc.map((v) => (
                <g key={v}>
                  <line x1={LE.trai} x2={rong - LE.phai} y1={y(v)} y2={y(v)} className={v ? 'gd-ke' : 'gd-day'} />
                  <text x={LE.trai - 8} y={y(v) + 4} textAnchor="end" className="gd-truc">{truc(v)}</text>
                </g>
              ))}
              {ds.map((g, k) => {
                const x0 = LE.trai + bang1 * k
                const het = g.cot.length * rCot + (g.cot.length - 1) * HO
                return (
                  <g key={k} onPointerEnter={() => datI(k)} onPointerDown={() => datI(k)} onClick={g.ma && onChon ? () => onChon(g.ma!) : undefined} className={g.ma && onChon ? 'gd-bam' : undefined}>
                    <rect x={x0} y={LE.tren} width={bang1} height={trong + LE.duoi} className={i === k ? 'gd-re' : g.ma && g.ma === chon ? 'gd-chon' : 'gd-vung'} />
                    {g.cot.map((c, j) => {
                      const x = x0 + (bang1 - het) / 2 + j * (rCot + HO)
                      const co = c.doan.filter((d) => d.v > 0)
                      let day = y(0)
                      return co.map((d, m) => {
                        const cuoi = m === co.length - 1
                        const c1 = Math.max(1, (trong * d.v) / dinh - (cuoi ? 0 : HO))
                        const yy = day - c1
                        day = yy - HO
                        return <path key={d.ten} d={hinh(x, yy, rCot, c1, cuoi)} fill={d.mau} opacity={c.nhat ? 0.5 : 1} />
                      })
                    })}
                    {(ds.length - 1 - k) % cach === 0 && <text x={Math.min(x0 + bang1 / 2, rong - g.nhan.length * 3.3 - 1)} y={cao - 7} textAnchor="middle" className="gd-truc">{g.nhan}</text>}
                  </g>
                )
              })}
            </svg>
          )}
          {n && i !== null && (
            <div className="gd-tip" style={LE.trai + bang1 * (i + 0.5) > rong / 2 ? { right: rong - LE.trai - bang1 * i + 6 } : { left: LE.trai + bang1 * (i + 1) + 6 }}>
              <div className="gd-tip-t">{n.ten}{n.ghi && <span> {n.ghi}</span>}</div>
              {n.cot.flatMap((c) => c.doan).map((d) => <div key={d.ten}><i style={{ background: d.mau }} /><b>{hien(d.v)}</b> {d.ten}</div>)}
              {n.cot.length === 1 && n.cot[0].doan.length > 1 && <div className="gd-tip-c"><b>{hien(tong(n.cot[0]))}</b> tổng</div>}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
