// Đã đăng nhập: có dữ liệu Pancake chuyển sang thì mở đúng tab (apTuPK / xemTuPK bản gốc).
// Gửi tài liệu → Hồ sơ mới / Gia hạn. Bảo lưu → tab Bảo lưu (GV, CSKH; Quản lý đổi sang vai GV; Sales mở trang học viên).
import { notifications } from '@mantine/notifications'
import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../core/api/client'
import type { EnrollmentSummary } from '../types'
import { useSession } from '../../core/session'
import { ROLE_TABS } from '../tabs'
import { tuPK } from '../../core/tro-ly/tuPancake'

type Tim = { how: string; rows: (EnrollmentSummary & { resBlock: string | null })[] }

export function NhanTuPancake() {
  const nav = useNavigate()
  const { role, isQl, setRole } = useSession()
  useEffect(() => {
    const chay = () => {
      const ma = tuPK.layXem()
      if (ma) {
        api<EnrollmentSummary>('/enrollments/by-code/' + ma)
          .then((e) => { nav(`/hoc-vien/${e.studentId}`); notifications.show({ message: `Đã mở hồ sơ ${ma}.` }) })
          .catch(() => notifications.show({ message: `Không thấy hồ sơ ${ma} trên web Hồ sơ.` }))
      }
      const d = tuPK.xemCho()
      if (!d) return
      if (d.viec === 'bl') {
        if (!ROLE_TABS[role].includes('bl')) {
          if (isQl) setRole('gv')
          else {
            tuPK.lay()
            api<Tim>('/pancake/find', { body: { conv: d.conv || '', ma: d.ma || [], gmail: d.gmail || [] } }).then((r) => {
              const h = r.rows.find((x) => !x.resBlock) || r.rows[0]
              if (h) nav(`/hoc-vien/${h.studentId}`)
              notifications.show({ message: 'Bảo lưu do GV hoặc CSKH nhập. Đã mở trang học viên.' })
            })
            return
          }
        }
        nav('/bao-luu')
      } else {
        nav('/ho-so-moi')
      }
    }
    chay()
    return tuPK.nghe(chay)
  }, [role, isQl]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
