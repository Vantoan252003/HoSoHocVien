import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { notifications } from '@mantine/notifications'
import { api, ApiError } from './client'
import type { Ntb, Approvals, Overview, PeopleList, PersonDetail, Recent, Staff, Suggestions, TaskBoard, EnrollmentSummary, MissingCodes } from './types'

export const useTabs = (o: { enabled?: boolean } = {}) =>
  useQuery({ queryKey: ['tabs'], queryFn: () => api<Record<string, number>>('/tabs'), refetchInterval: 60_000, enabled: o.enabled ?? true })
export const useTasks = () => useQuery({ queryKey: ['tasks'], queryFn: () => api<TaskBoard>('/tasks'), refetchInterval: 60_000 })
export const useNtb = (enabled: boolean) => useQuery({ queryKey: ['ntb'], queryFn: () => api<Ntb | null>('/nhac-tra-bai'), refetchInterval: 60_000, enabled })
export const useMissingCodes = () => useQuery({ queryKey: ['missing-codes'], queryFn: () => api<MissingCodes>('/missing-codes'), refetchInterval: 120_000 })
export const useStudents = (p: Record<string, string | number>) => {
  const qs = new URLSearchParams(Object.entries(p).map(([k, v]) => [k, String(v)])).toString()
  return useQuery({ queryKey: ['students', qs], queryFn: () => api<PeopleList>('/students?' + qs), placeholderData: (prev) => prev })
}
export const useStudent = (sid: number) => useQuery({ queryKey: ['student', sid], queryFn: () => api<PersonDetail>('/students/' + sid), retry: false, enabled: sid > 0 })
export const useSearch = (q: string) =>
  useQuery({ queryKey: ['search', q], queryFn: () => api<(EnrollmentSummary & { gmail: string })[]>('/search?q=' + encodeURIComponent(q)), enabled: q.trim().length >= 2 })
export const useRecent = () => useQuery({ queryKey: ['recent'], queryFn: () => api<Recent>('/enrollments/recent') })
export const useOverview = () => useQuery({ queryKey: ['overview'], queryFn: () => api<Overview>('/overview') })
export const useSuggestions = () => useQuery({ queryKey: ['suggestions'], queryFn: () => api<Suggestions | null>('/suggestions'), refetchInterval: 60_000 })
export const useApprovals = () => useQuery({ queryKey: ['approvals'], queryFn: () => api<Approvals>('/approvals') })
export const useStaff = () => useQuery({ queryKey: ['staff'], queryFn: () => api<Staff[]>('/staff') })
export const useBatches = () =>
  useQuery({ queryKey: ['batches'], queryFn: () => api<{ id: number; kind: string; days: number; reason: string; by: string; on: string; count: number }[]>('/bulk-batches') })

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
    },
    onError: (e: unknown) => {
      if (!opts.silent) notifications.show({ color: 'red', title: 'Chưa làm được', message: e instanceof ApiError ? e.message : String(e) })
    },
  })
}

/** Kiểm tra trước (xem trước kết quả) — không ghi gì. */
export function usePreview<TOut>(key: unknown[], path: string, body: unknown, enabled = true) {
  return useQuery({ queryKey: ['preview', ...key, JSON.stringify(body)], queryFn: () => api<TOut>(path, { body }), enabled, placeholderData: (p) => p, staleTime: 0 })
}
