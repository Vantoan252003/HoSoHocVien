// Gọi máy chủ của Đăng ký ca (backend/app/dang_ky_ca, /api/ca/…).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../core/api/client'
import type { TT } from './luat'
import { toast } from './toast'

export interface YeuCau { them: number[]; bo: number[]; ly: string; luc: string; nguon?: string }
export interface KetQuaYc { tt: 'ok' | 'no'; ai: string; f?: number | null; ly?: string }
export interface LichGv {
  tt: Exclude<TT, 'chot'>
  sel: number[]
  selGui: number[] | null
  guiLuc: string
  rieng: Record<string, number>
  tang: number[]
  yc: YeuCau | null
  ycKq: KetQuaYc | null
}
export interface Tuan {
  tuan: string
  ten: string
  ngay: string[]
  han: string
  hanTxt: string
  quaHan: boolean
  khoa: boolean
  tuanDk: string
  tuanNay: string
  soGv: number
  // GV
  toi?: LichGv
  dem?: Record<string, number>
  truoc?: number[]
  tenTruoc?: string
  // Quản lý
  ds?: (LichGv & { id: string; ten: string })[]
  check?: Record<string, { n: string; muon: boolean }>
  quyen?: Record<string, Record<string, boolean>>
  daXuLy?: { tm: string; n: string; txt: string }[]
}

export const useTuan = (tuan: string | null) =>
  useQuery({ queryKey: ['ca', 'tuan', tuan], queryFn: () => api<Tuan>('/ca/tuan' + (tuan ? '?tuan=' + tuan : '')), refetchInterval: 60_000 })
export const useNhatKy = () =>
  useQuery({ queryKey: ['ca', 'nhat-ky'], queryFn: () => api<{ tm: string; ai: string; viec: string; xau: boolean }[]>('/ca/nhat-ky') })

/** Ghi lên máy chủ; lỗi thì báo bằng thanh báo của Đăng ký ca. Xong thì làm mới dữ liệu Đăng ký ca. */
export function useGhi<V, O = { ok: boolean }>(path: string, o: { im?: boolean } = {}) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: V) => api<O>(path, { body }),
    onSuccess: () => { if (!o.im) qc.invalidateQueries({ queryKey: ['ca'] }) },
    onError: (e: unknown) => toast(e instanceof ApiError ? e.message : 'Chưa lưu được, thử lại sau.'),
  })
}
