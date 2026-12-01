// 28/11 (dongBoThe bản gốc): mỗi lần lưu (bảo lưu, sửa đợt, cộng ngày, sửa hồ sơ, hồ sơ mới…) ⇒ gửi thẻ mới của đúng học viên đó
// cho tiện ích Trợ lý (nhan-ho-so.js cất tạm), khung Trợ lý đang mở hội thoại đó hiện ngay. Hồ sơ bị xoá ⇒ báo bỏ thẻ (the-hv-xoa).
// Lần đầu chỉ ghi nhớ, không gửi (như bản gốc). Không ghi gì vào Pancake.
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { api } from '../../core/api/client'
import { gui } from '../../core/tro-ly/kenh'

type The = Record<string, unknown>

export function DongBoThe() {
  const { data } = useQuery({ queryKey: ['the-hv'], queryFn: () => api<{ ngay: number | null; the: Record<string, The> }>('/the-hv') })
  const da = useRef<Map<string, string> | null>(null)
  useEffect(() => {
    if (!data) return
    const moi = new Map(Object.entries(data.the).map(([k, v]) => [k, JSON.stringify(v)]))
    const cu = da.current
    da.current = moi
    if (!cu) return
    for (const [k, j] of moi) {
      if (cu.get(k) === j) continue
      gui('the-hv', { k, ngay: data.ngay ?? 0, the: JSON.parse(j) })
    }
    for (const k of cu.keys()) {
      if (moi.has(k)) continue
      const ma = k.split(' ')[0]
      if (/^[A-Z]\d{5}$/.test(ma)) gui('the-hv-xoa', { k: ma })
    }
  }, [data])
  return null
}
