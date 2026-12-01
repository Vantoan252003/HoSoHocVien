// Nối bộ máy bản gốc (may.js) với React: nạp dữ liệu từ máy chủ, báo thanh trên vẽ lại khi bộ máy đổi.
import { useQuery } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'
import { api } from '../../core/api/client'

let ver = 0
const nghe = new Set<() => void>()
/** Bộ máy gọi khi vẽ lại (đổi khoảng ngày Kết quả, chốt cấp bậc…) */
export function baoDoi() { ver++; nghe.forEach((f) => f()) }
/** Thanh trên / dải nhắc dùng: đổi theo bộ máy */
export const useMayDoi = () => useSyncExternalStore((f) => { nghe.add(f); return () => { nghe.delete(f) } }, () => ver)

export const useDuLieu = () => useQuery({ queryKey: ['ca', 'du-lieu'], queryFn: () => api<unknown>('/ca/du-lieu'), refetchInterval: 120_000 })
