// Nhắc trả bài · Quản lý: khai đợt nghỉ nhắc + bảng theo ngày (tới hạn / đã xử lý / rớt sang tồn / nhắc bù), theo bản gốc 01/12/2026 (nhomQuanLyNTB).
// Ai cũng xem được; chỉ quản lý khai / bỏ đợt nghỉ. Ghi đi qua tiện ích Trợ lý (tin "nhac-tb", path "luat") như bản gốc.
import { useState } from 'react'
import type { Ntb } from '../types'
import { bao } from '../../core/components/GocUi'
import { OngNgay } from '../../core/components/OngNgay'
import { iso } from '../../core/lib/ngay'

export function NtbQuanLy({ ntb, sua, mo, doiMo, gui }: { ntb: Ntb; sua: boolean; mo: boolean; doiMo: () => void; gui: (body: Record<string, unknown>) => void }) {
  const [tu, datTu] = useState('')
  const [den, datDen] = useState('')
  const [ten, datTen] = useState('')
  const ng = ntb.nghi || [], bang = ntb.theoNgay || []
  const khai = () => {
    if (!tu || !den) { bao('Chọn từ ngày và tới ngày.'); return }
    gui({ conv: '', loai: 'nghi', ngay: tu, den, lydo: ten.trim() })
  }
  return (
    <>
      <p className="sub">Quản lý: đợt nghỉ nhắc và bảng theo ngày <button className="lk" onClick={doiMo}>{mo ? 'Ẩn' : 'Xem'}</button></p>
      {mo && <>
        {ng.length ? ng.map((n) => (
          <div className="ntb-chot" style={{ margin: '4px 0' }} key={n.tuN}>
            <span><b>{n.ten}</b> · {n.tu} – {n.den}{n.dang ? ' · đang nghỉ' : ''} <span className="meta">{n.ai || ''}</span></span>
            {sua && <button className="lk" onClick={() => gui({ conv: '', loai: 'nghi_xoa', ngay: iso(n.tuN) })}>Bỏ đợt này</button>}
          </div>
        )) : <p className="meta">Chưa khai đợt nghỉ nào.</p>}
        {sua && (
          <div className="ntb-chot" style={{ margin: '4px 0', alignItems: 'flex-start' }}>
            <label style={{ width: 170 }}>Nghỉ từ ngày<OngNgay id="ntb-tu" value={tu} onChange={datTu} /></label>
            <label style={{ width: 170 }}>Tới ngày<OngNgay id="ntb-den" value={den} onChange={datDen} /></label>
            <input placeholder="Tên đợt nghỉ, vd Tết" style={{ maxWidth: 180 }} value={ten} onChange={(e) => datTen(e.currentTarget.value)} />
            <button className="btn phu" onClick={khai}>Khai đợt nghỉ</button>
          </div>
        )}
        {bang.length ? (
          <div className="list">{bang.map((r) => (
            <div className="row" key={r.ngay} style={{ gridTemplateColumns: '.6fr 1fr 1fr 1fr 1fr' }}>
              <b>{r.ngay}{r.nghi && <> <span className="meta">nghỉ</span></>}</b>
              <span>Tới hạn {r.toiHan}</span>
              <span>Đã xử lý {r.xuLy}{r.tuNhan ? <> <span className="meta">· {r.tuNhan} tự nhắn lại</span></> : null}</span>
              <span style={r.rot && !r.nghi ? { color: 'var(--danger-fg)' } : undefined}>{r.rot == null ? 'đang làm' : r.nghi ? `Dồn ${r.rot}` : `Rớt sang tồn ${r.rot}`}</span>
              <span>Nhắc bù {r.bu}</span>
            </div>
          ))}</div>
        ) : <p className="meta">Bảng bắt đầu ghi từ hôm nay, mai có dòng đầu tiên đủ số.</p>}
      </>}
    </>
  )
}
