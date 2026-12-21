// Gọi máy chủ kiểu dùng chung cho mọi công cụ: ghi (useWrite), xem trước (usePreview), nhân sự.
import { notifications } from '@mantine/notifications'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from './client'
import type { Staff } from './types'

export const useStaff = () => useQuery({ queryKey: ['staff'], queryFn: () => api<Staff[]>('/staff') })

/** Gọi API ghi; xong thì làm mới toàn bộ dữ liệu đang xem và báo kết quả. */
export function useWrite<TVars = void, TOut = { ok: boolean }>(
  req: (v: TVars) => { path: string; body?: unknown; method?: string },
  opts: { ok?: string | ((r: TOut) => string); silent?: boolean } = {},
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: TVars) => {
      const r = req(v)
      return api<TOut>(r.path, { method: r.method || 'POST', body: r.body ?? {} })
    },
    onSuccess: (r) => {
      qc.invalidateQueries()
      const msg = typeof opts.ok === 'function' ? opts.ok(r) : opts.ok
      if (msg) notifications.show({ color: 'teal', message: msg })
      // 14/12: đã lưu nhưng còn một việc phải làm tay (vd gắn tag Bảo lưu khi Trợ lý tắt) ⇒ dòng nhắc đứng yên tới khi tự đóng
      const nhac = (r as { nhacTag?: string | null } | null)?.nhacTag
      if (nhac) notifications.show({ color: 'orange', message: nhac, autoClose: false })
    },
    onError: (e: unknown) => {
      if (!opts.silent) notifications.show({ color: 'red', title: 'Chưa làm được', message: e instanceof ApiError ? e.message : 'Không kết nối được máy chủ. Thử lại sau.' }) // 19/12 Uỷ ban 31b: không hiện "TypeError: Failed to fetch"
    },
  })
}

/** Kiểm tra trước (xem trước kết quả) — không ghi gì. */
export function usePreview<TOut>(key: unknown[], path: string, body: unknown, enabled = true) {
  return useQuery({ queryKey: ['preview', ...key, JSON.stringify(body)], queryFn: () => api<TOut>(path, { body }), enabled, placeholderData: (p) => p, staleTime: 0 })
}
