// Quản lý · Mã đăng nhập: chép theo renderMa bản gốc. Mã lưu dạng đã mã hoá nên không có nút "Hiện mã":
// chỉ thấy mã ngay lúc vừa cấp (để chép gửi riêng). Một mã dùng chung cho cả Hồ sơ học viên và Đăng ký ca.
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api, ApiError } from '../../core/api/client'
import { useStaff } from '../../core/api/hooks'
import { toast } from '../toast'

export function MaDangNhap() {
  const q = useStaff()
  const qc = useQueryClient()
  const [hoiCap, datHoiCap] = useState<string | null>(null)
  const [vua, datVua] = useState<{ id: string; code: string } | null>(null)
  const cap = useMutation({
    mutationFn: (id: string) => api<{ code: string }>(`/staff/${id}/reset-code`, { body: {} }),
    onError: (e: unknown) => toast(e instanceof ApiError ? e.message : 'Chưa cấp được, thử lại sau.'),
    onSettled: () => qc.invalidateQueries({ queryKey: ['staff'] }),
  })
  const ds = (q.data || []).filter((p) => p.active && p.shiftRole)
  const soGv = ds.filter((p) => p.shiftRole === 'gv').length
  const soQl = ds.length - soGv
  const sapXep = [...ds.filter((p) => p.shiftRole === 'gv'), ...ds.filter((p) => p.shiftRole === 'ql')]
  const chep = (ten: string, code: string) => {
    const t = `Mã đăng ký ca của ${ten}: ${code}. Giữ riêng, không gửi vào nhóm.`
    ;(navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(
      () => toast('Đã chép tin nhắn gửi mã, dán vào chat riêng với ' + ten + '.'),
      () => toast('Không chép được, chép tay: ' + code),
    )
  }
  return (
    <>
      <section className="card board" aria-label="Mã đăng nhập">
        <div className="board-head"><h2>Mã đăng nhập</h2><span className="muted">{soGv} GV · {soQl} quản lý</span></div>
        <div style={{ overflowX: 'auto' }}><table className="codes"><thead><tr><th>Tên</th><th>Mã NS</th><th>Vai</th><th>Mã</th><th /></tr></thead><tbody>
          {sapXep.map((p) => {
            if (hoiCap === p.id) return (
              <tr key={p.id} className="hoi"><td colSpan={4}>Cấp mã mới cho {p.name}? Mã cũ hết dùng ngay.</td>
                <td className="act"><button className="btn danger" disabled={cap.isPending} onClick={() => cap.mutate(p.id, { onSuccess: (r) => { datHoiCap(null); datVua({ id: p.id, code: r.code }); toast(`Mã mới của ${p.name}: ${r.code}. Mã cũ đã hết dùng.`) } })}>Cấp mã mới</button> <button className="btn" onClick={() => datHoiCap(null)}>Quay lại</button></td></tr>
            )
            const moi = vua?.id === p.id ? vua.code : null
            return (
              <tr key={p.id} className={moi ? 'moi' : ''}><td>{p.name}</td><td className="muted">{p.id}</td><td className="muted">{p.shiftRole === 'ql' ? 'Quản lý' : 'GV'}</td>
                <td><span className={'k ' + (moi ? '' : 'an')}>{moi ? moi.slice(0, 3) + ' ' + moi.slice(3) : '••• •••'}</span></td>
                <td className="act">{moi && <><button className="btn" onClick={() => chep(p.name, moi)}>Chép</button> </>}<button className="btn" title="Cấp một lần lúc đầu, gửi riêng qua tin nhắn. GV mở link chung, gõ mã 6 số là vào lịch của mình. Mất hay lộ mã thì cấp mới, mã cũ hết dùng ngay." onClick={() => datHoiCap(p.id)}>Cấp mã mới</button></td></tr>
            )
          })}
        </tbody></table></div>
      </section>
      <aside>
        <section className="card panel"><h3>Luật an toàn</h3><ol className="open" title="Không có hai người trùng mã, không cấp mã dễ đoán. Máy chủ chỉ giữ bản đã mã hoá.">
          <li>Gửi mã riêng qua tin nhắn. Lộ mã thì Cấp mã mới, mã cũ hết dùng ngay.</li>
          <li>Sai 5 lần khoá 15 phút.</li>
          <li>Mã chỉ hiện một lần lúc cấp, dùng chung cho Hồ sơ học viên.</li></ol></section>
      </aside>
    </>
  )
}
