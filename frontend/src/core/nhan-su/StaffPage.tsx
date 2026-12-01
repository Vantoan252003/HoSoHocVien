// Tab Nhân sự & mã đăng nhập (quản lý): chép theo renderNS của bản gốc (demo/ho-so-hoc-vien-thu.html).
// Khác bản gốc một chỗ, cố ý: máy chỉ giữ mã đã mã hoá nên không có nút "Hiện mã". Mã mới chỉ hiện một lần, ngay trên dòng vừa cấp.
import { useState } from 'react'
import { useStaff, useWrite } from '../../ho-so/api'
import { bao } from '../components/GocUi'
import { copyText } from '../lib/format'
import { Ava } from '../shell/Ava'

const AI: Record<string, string> = { cskh: 'CSKH', gv: 'GV', ql: 'Quản lý', sales: 'Sales' }

export function StaffPage() {
  const q = useStaff()
  /** Đang hỏi "Cấp mã mới cho …?" (hoiCapNS) */
  const [hoi, datHoi] = useState<string | null>(null)
  /** Người vừa cấp mã và mã mới (vuaCapNS) — chỉ giữ trên trang này, đổi tab là mất */
  const [vua, datVua] = useState<{ id: string; code: string } | null>(null)
  const cap = useWrite<string, { code: string }>((id) => ({ path: `/staff/${id}/reset-code` }))
  if (!q.data) return <p className="meta">Đang tải…</p>

  return (
    <div className="card">
      <div className="mhead" style={{ margin: 0 }}><h2>Nhân sự &amp; mã đăng nhập</h2></div>
      <p className="meta">Mỗi người có một <b>mã nhân sự</b> cố định, ghi vào nhật ký, dùng chung cho Hồ sơ học viên và Đăng ký ca. <b>Mã đăng nhập</b> 6 số là bí mật, mỗi người tự giữ; cấp mã mới thì mã cũ hết dùng ở cả 2 công cụ.</p>
      <div style={{ overflowX: 'auto' }}>
        <table className="dot">
          <thead><tr><th>Mã NS</th><th>Tên</th><th>Hồ sơ học viên</th><th>Đăng ký ca</th><th>Mã đăng nhập</th><th /></tr></thead>
          <tbody>{q.data.map((p) => {
            if (hoi === p.id) {
              return (
                <tr key={p.id} className="hoi">
                  <td colSpan={5}>Cấp mã mới cho {p.name}? Mã cũ hết dùng ngay, ở cả 2 công cụ.</td>
                  <td>
                    <button className="btn" disabled={cap.isPending} onClick={() => cap.mutate(p.id, {
                      onSuccess: (r) => { datHoi(null); datVua({ id: p.id, code: r.code }); bao(`Mã mới của ${p.name}: ${r.code}. Mã cũ đã hết dùng.`) },
                    })}>Cấp mã mới</button>{' '}
                    <button className="lk" onClick={() => datHoi(null)}>Thôi</button>
                  </td>
                </tr>
              )
            }
            const moi = vua?.id === p.id ? vua.code : null
            return (
              <tr key={p.id} className={moi ? 'moi' : undefined} style={p.active ? undefined : { opacity: 0.5 }} title={p.active ? undefined : 'Đã nghỉ'}>
                <td><b>{p.id}</b></td>
                <td><span className="ten-ava"><Ava ten={p.name} px={20} />{p.name}</span></td>
                <td>{p.role ? AI[p.role] : '—'}</td>
                <td>{p.shiftRole ? (p.shiftRole === 'ql' ? 'Quản lý' : 'GV') : '—'}</td>
                <td><span className="k">{moi ? moi.slice(0, 3) + ' ' + moi.slice(3) : '••• •••'}</span></td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  {moi && <><button className="lk" onClick={() => copyText(moi).then((ok) => bao(ok ? 'Đã chép mã. Gửi riêng cho người đó.' : 'Không chép được.'))}>Chép</button> · </>}
                  <button className="lk" onClick={() => datHoi(p.id)}>Cấp mã mới</button>
                </td>
              </tr>
            )
          })}</tbody>
        </table>
      </div>
      <p className="meta" style={{ marginTop: 10 }}>Máy chỉ giữ mã đã mã hoá, nên không xem lại được mã cũ: ai quên mã thì cấp mã mới. Mã mới chỉ hiện một lần ở dòng vừa cấp, rời trang là không xem lại được.</p>
    </div>
  )
}
