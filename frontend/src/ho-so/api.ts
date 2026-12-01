// Gọi máy chủ của Hồ sơ học viên (backend/app/ho_so).
import { useQuery } from '@tanstack/react-query'
import { api } from '../core/api/client'
import { useSession } from '../core/session'
import type { Meta, Ntb, Approvals, Overview, PeopleList, PersonDetail, Recent, Suggestions, TaskBoard, EnrollmentSummary, MissingCodes } from './types'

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
export const useBatches = () =>
  useQuery({ queryKey: ['batches'], queryFn: () => api<{ id: number; kind: string; days: number; reason: string; by: string; on: string; count: number }[]>('/bulk-batches') })

/** Danh mục của Hồ sơ (gói, khoá, tin mẫu, hôm nay theo ngày đang xem…) */
export function useMeta(enabled = true) {
  const { day, user } = useSession()
  return useQuery({ queryKey: ['meta', day], queryFn: () => api<Meta>('/meta'), staleTime: 60_000, enabled: enabled && !!user?.role }).data
}

export { usePreview, useStaff, useWrite } from '../core/api/hooks'
