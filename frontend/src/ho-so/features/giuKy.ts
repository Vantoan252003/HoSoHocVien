// Ai đã được bấm "Giữ kỳ" trong khung "Đang bảo lưu mà đã gửi bài" (GB_GIU bản gốc).
import { useEffect, useState } from 'react'
import { useSuggestions } from '../api'

/** Học viên muốn giữ kỳ ("hội thoại|ngày bắt đầu đợt"): chỉ nhớ tới khi tải lại trang, như GB_GIU bản gốc. Số trên tab cũng trừ theo đây */
const GIU = new Set<string>()
const nghe = new Set<() => void>()
export const datGiu = (k: string, giu: boolean) => { if (giu) GIU.add(k); else GIU.delete(k); nghe.forEach((f) => f()) }
export function useGiu() {
  const [, ve] = useState(0)
  useEffect(() => { const f = () => ve((x) => x + 1); nghe.add(f); return () => { nghe.delete(f) } }, [])
  return GIU
}
/** Số người đã bấm Giữ kỳ mà máy chủ vẫn đang đếm trên tab Bảo lưu */
export function useSoGiuKy(xem: boolean) {
  const giu = useGiu()
  const ds = useSuggestions(xem && giu.size > 0).data?.dangGui
  return giu.size ? (ds || []).filter((r) => giu.has(r.key)).length : 0
}
