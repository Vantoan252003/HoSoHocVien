// Ô "Bản thử: mã của từng người" dưới khung đăng nhập, y renderLogin của bản gốc (Hồ sơ: .dn-thu, Đăng ký ca: .testcodes).
// Chỉ hiện ở bản thử: máy chủ trả danh sách khi bật HIEN_MA_THU (backend/app/core/ma_thu.py), bản thật trả 404 ⇒ không vẽ gì.
// Bấm một dòng là điền mã và vào luôn, như bản gốc.
import { useEffect, useState } from 'react'
import { api } from './api/client'
import { Ava } from './shell/Ava'

interface NguoiThu { ten: string; vai: string | null; vaiCa: string | null; ma: string }

// Thứ tự nhóm của bản gốc: Hồ sơ NHOM_VAI, Đăng ký ca GV rồi Quản lý
const NHOM: Record<'hs' | 'ca', [string, string][]> = {
  hs: [['gv', 'GV'], ['cskh', 'CSKH'], ['sales', 'Sales'], ['ql', 'Quản lý']],
  ca: [['gv', 'GV'], ['ql', 'Quản lý']],
}
const moSan: Record<'hs' | 'ca', boolean> = { hs: false, ca: false } // nhớ mở / đóng như tcMo, tcOpen của bản gốc

export function MaThu({ loai, onChon }: { loai: 'hs' | 'ca'; onChon: (ma: string) => void }) {
  const [ds, setDs] = useState<NguoiThu[]>([])
  useEffect(() => {
    api<{ ds: NguoiThu[] }>('/auth/ma-thu', { noDay: true }).then((r) => setDs(r.ds || []), () => setDs([]))
  }, [])
  if (!ds.length) return null

  const vaiCua = (p: NguoiThu) => (loai === 'hs' ? p.vai : p.vaiCa)
  const nhom = NHOM[loai].map(([v, t]) => [t, ds.filter((p) => vaiCua(p) === v)] as const).filter(([, ps]) => ps.length)
  const [lop, lopNhom] = loai === 'hs' ? ['card dn-thu', 'vai'] : ['card testcodes', 'ql']
  const meta = loai === 'hs' ? 'meta' : 'muted'
  const dauNhom = { borderTop: 0, marginTop: 0, paddingTop: 0 }

  return (
    <details className={lop} open={moSan[loai]} onToggle={(e) => { moSan[loai] = (e.target as HTMLDetailsElement).open }}>
      <summary>Bản thử: mã của từng người</summary>
      <div className={loai === 'hs' ? 'dn-ds' : 'tc'}>
        {nhom.map(([t, ps], i) => (
          <NhomMa key={t} ten={t} lop={lopNhom} kieu={i ? undefined : dauNhom} ps={ps} onChon={onChon} />
        ))}
      </div>
      <p className={meta} style={{ margin: '8px 0 0' }}>Bấm một dòng để điền mã. Bản thật không có ô này.</p>
    </details>
  )
}

function NhomMa({ ten, lop, kieu, ps, onChon }: { ten: string; lop: string; kieu?: React.CSSProperties; ps: readonly NguoiThu[]; onChon: (ma: string) => void }) {
  return (
    <>
      <div className={lop} style={kieu}>{ten}</div>
      {ps.map((p) => (
        <button key={p.ten} type="button" onClick={() => onChon(p.ma)}>
          <span className="ten-ava"><Ava ten={p.ten} px={20} />{p.ten}</span><span className="k">{p.ma}</span>
        </button>
      ))}
    </>
  )
}
