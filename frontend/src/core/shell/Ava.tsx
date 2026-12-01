// Ảnh đại diện nhân sự, dùng chung cho hai công cụ. Mỗi người tự chọn ava ở Đăng ký ca (bấm ava cạnh tên),
// lưu ở máy chủ nên cả đội cùng thấy. Chưa chọn thì hiện chữ cái đầu trên nền màu (avaCoBan của bản gốc).
import { useQuery } from '@tanstack/react-query'
import { api } from '../api/client'
import { useSession } from '../session'
import { avaCoBan, napAva } from './avaVe.js'

let daNap: unknown = null

/** Danh sách ava cả đội (tên → ava). Đổi ava thì làm mới khoá ['ava']. */
export function useAvaDs() {
  const { hasToken } = useSession()
  const q = useQuery({ queryKey: ['ava'], queryFn: () => api<Record<string, unknown>>('/ava'), enabled: hasToken, staleTime: 60_000 })
  if (q.data && q.data !== daNap) { daNap = q.data; napAva(q.data) }
  return q.data
}

export function Ava({ ten, px = 22 }: { ten: string; px?: number }) {
  useAvaDs()
  return <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: avaCoBan(ten, px) }} />
}
