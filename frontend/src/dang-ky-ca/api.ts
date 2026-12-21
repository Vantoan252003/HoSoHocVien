// Gọi máy chủ của Đăng ký ca (backend/app/dang_ky_ca, /api/ca/…).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from '../core/api/client'
import type { TT } from './luat'
import { toast } from './toast'

export interface YeuCau { them: number[]; bo: number[]; ly: string; luc: string; nguon?: string }
export interface KetQuaYc { tt: 'ok' | 'no'; ai: string; f?: number | null; ly?: string; tuDuyet?: boolean; luot?: number }
/** Lượt đổi giờ của tuần (thầy 19/12): 3 tự duyệt + 3 chờ Quản lý; một lần gửi tối đa moiLan thay đổi */
export interface Luot { da: number; tuDuyet: number; toiDa: number; moiLan: number }
/** Xin nghỉ sớm (đề xuất BÍ THƯ cho Q8) */
export interface NghiSom { id: number; ks: number[]; txt: string; ly: string; tt: 'cho' | 'ok' | 'no'; ai: string | null; lyQl: string | null; luc: string }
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
  /** BÍ THƯ 20/12: luật đang áp (Quản lý sửa được). can: số người cần mỗi ca theo thứ tự CA; moTa: câu dấu "?" dựng ở máy chủ */
  luat?: { can: number[]; toiDa: number; moTa: MoTa }
  // GV
  toi?: LichGv
  dem?: Record<string, number>
  truoc?: number[]
  tenTruoc?: string
  luot?: Luot
  nghiSom?: NghiSom | null
  // Quản lý
  ds?: (LichGv & { id: string; ten: string })[]
  check?: Record<string, { n: string; muon: boolean }>
  quyen?: Record<string, Record<string, boolean>>
  daXuLy?: { tm: string; n: string; txt: string }[]
  /** thieu (ĐẸP lượt 33): giờ dưới mức người trực nếu Quản lý đồng ý; chỉ báo, không chặn */
  nghiSomCho?: (NghiSom & { sid: string; n: string; thieu?: { k: number; txt: string; con: number; can: number }[] })[]
  thieuTuDuyet?: { k: number; n: string; txt: string; co: number; can: number }[]
  luotGv?: Record<string, number>
  /** Q12: bài bot giao lượt đã trả về (Quản lý: cả đội; GV: của mình) */
  traVe?: TraVe[]
}
export interface MoTa { doiGio: string; han: string; can: string; heSo: string; nghiSom: string; vaoSom: string }
export interface LuatSo { tuDuyet: number; toiDa: number; moiLan: number; hanGio: number; can: number[] }
export interface Luat {
  luat: LuatSo; macDinh: LuatSo; moTa: MoTa; ca: string[]; sua: boolean
  gioiHan?: Record<'toiDa' | 'moiLan' | 'hanGio' | 'can', [number, number]>
  lichSu?: { tm: string; ai: string; viec: string }[]
}
/** Số người cần của ca ci theo luật đang áp (Quản lý sửa được). */
export const canCa = (t: Tuan, ci: number) => t.luat?.can[ci] ?? 0
export const useLuat = () => useQuery({ queryKey: ['ca', 'luat'], queryFn: () => api<Luat>('/ca/luat') })
export interface TraVe { id: number; n: string; hv: string; cid: string; page: string; lyDo: string; tra: string; giaoLai: string | null; giaoLaiLuc: string | null }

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
