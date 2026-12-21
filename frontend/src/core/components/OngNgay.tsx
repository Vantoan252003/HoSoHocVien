// Ô ngày của bản gốc (oNgay): gõ kiểu 28/11, có nút 📅 mở lịch, hàng nút nhanh và dòng "Thứ Ba · ngày mai" bên dưới.
// Ô số ngày (oSoNgay): số + các nút hay dùng 7, 10, 14…
import { useEffect, useRef, useState } from 'react'
import { dongLich, moLich } from '../lib/lich'
import { docNgay, hienNgay, thuCua } from '../lib/ngay'
import { useSession } from '../session'

export function OngNgay({ id, value, onChange, nhanh = [] }: {
  id: string
  value: string
  onChange: (iso: string) => void
  /** [chữ trên nút, ngày ISO] */
  nhanh?: [string, string][]
}) {
  const homNay = useSession().today
  const [chu, datChu] = useState(hienNgay(value))
  const [sai, datSai] = useState(false)
  const o = useRef<HTMLDivElement>(null)
  // Giá trị đổi từ ngoài (nút nhanh, ô khác tính ra) thì hiện lại cho khớp
  useEffect(() => {
    datChu((c) => (docNgay(c, true, homNay) === value ? c : hienNgay(value)))
    datSai(false)
  }, [value, homNay])

  const go = (t: string) => {
    datChu(t)
    const v = docNgay(t, false, homNay)
    if (v === undefined) return
    datSai(v === null)
    onChange(v ?? '')
  }
  const roi = () => {
    const v = docNgay(chu, true, homNay)
    if (v == null) { datSai(true); onChange(''); return }
    datSai(false)
    datChu(hienNgay(v))
    onChange(v)
  }
  const bamLich = () => {
    if (!o.current) return
    moLich({
      neo: o.current, value: docNgay(chu, true, homNay) || '', homNay,
      chon: (v) => { datChu(hienNgay(v)); datSai(false); onChange(v) },
    })
  }
  useEffect(() => dongLich, [])

  return (
    <>
      <div className="ongay" ref={o}>
        <input type="text" inputMode="numeric" autoComplete="off" id={id} value={chu} placeholder="VD: 28/11" onChange={(e) => go(e.currentTarget.value)} onBlur={roi} />
        <button type="button" className="lich" aria-label="Chọn trên lịch" title="Chọn trên lịch" onClick={bamLich}>📅</button>
      </div>
      {nhanh.length > 0 && (
        <div className="nhanh">
          {nhanh.map(([t, v]) => <button key={t} type="button" className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{t}</button>)}
        </div>
      )}
      <small className={`thu${sai ? ' loi' : ''}`}>{sai ? 'Ngày chưa đúng. Gõ kiểu 28/11 hoặc 28/11/2026.' : thuCua(value, homNay)}</small>
    </>
  )
}

const SO_HAY_DUNG = [7, 10, 14, 21, 30, 60, 90]

export function OSoNgay({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="songay">
      <input type="number" min={1} max={365} id={id} value={value} placeholder="ngày" onChange={(e) => onChange(e.currentTarget.value)} />
      <span className="nhanh" style={{ margin: 0 }}>
        {SO_HAY_DUNG.map((n) => <button key={n} type="button" className={String(n) === value ? 'on' : ''} onClick={() => onChange(String(n))}>{n}</button>)}
      </span>
    </div>
  )
}
