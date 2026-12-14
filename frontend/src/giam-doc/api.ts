// Gọi máy chủ của khung Giám đốc. Máy chủ chặn mọi người khác (403); ở đây chỉ để biết có hiện nút hay không.
import { useQuery } from '@tanstack/react-query'
import { api } from '../core/api/client'
import { useSession } from '../core/session'
import type { DanhSach, DoanhThu, HocVien, KiemSoat, Ky, ToanCanh } from './types'

const doc = <T>(khoa: unknown[], duong: string) => ({ queryKey: ['giam-doc', ...khoa], queryFn: () => api<T>('/giam-doc' + duong, { noDay: true }), refetchInterval: 300_000 })

/** undefined = chưa biết */
export function useLaGiamDoc(): boolean | undefined {
  const { user, isQl } = useSession()
  const q = useQuery({ queryKey: ['giam-doc', 'toi', user?.id], queryFn: () => api<{ giamDoc: boolean }>('/giam-doc/toi', { noDay: true }), enabled: isQl, staleTime: Infinity, retry: 1 })
  return !user ? undefined : !isQl || q.isError ? false : q.data?.giamDoc
}
export const useToanCanh = () => useQuery(doc<ToanCanh>(['toan-canh'], '/toan-canh'))
export const useDoanhThu = (ky: Ky, ma: string | null) =>
  useQuery({ ...doc<DoanhThu>(['doanh-thu', ky, ma], `/doanh-thu?ky=${ky}${ma ? '&ma=' + ma : ''}`), placeholderData: (cu) => cu })
export const useHocVien = () => useQuery(doc<HocVien>(['hoc-vien'], '/hoc-vien'))
export const useKiemSoat = () => useQuery(doc<KiemSoat>(['kiem-soat'], '/kiem-soat'))
export const useDanhSach = (ma: string) => useQuery({ ...doc<DanhSach>(['danh-sach', ma], '/danh-sach/' + encodeURIComponent(ma)), retry: false })
