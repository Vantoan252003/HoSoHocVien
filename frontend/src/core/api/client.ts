// Gọi máy chủ: tự gắn mã phiên đăng nhập và ngày đang xem (?ngay=).

const TOKEN_KEY = 'hshv.token'
// Địa chỉ máy chủ API. Để trống = gọi /api cùng địa chỉ trang (Vite chuyển tiếp sang backend).
const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '')
let viewDay: string | null = null

export const tokenStore = {
  get: () => {
    try { return sessionStorage.getItem(TOKEN_KEY) } catch { return null }
  },
  set: (t: string | null) => {
    try { if (t) sessionStorage.setItem(TOKEN_KEY, t); else sessionStorage.removeItem(TOKEN_KEY) } catch { /* trình duyệt chặn lưu */ }
  },
}

export function setViewDay(d: string | null) { viewDay = d }

export class ApiError extends Error {
  status: number
  errors?: Record<string, string>
  retryAfter?: number // số giây phải chờ (máy chủ gửi kèm khi tạm khoá đăng nhập)
  constructor(status: number, message: string, errors?: Record<string, string>, retryAfter?: number) {
    super(message)
    this.status = status
    this.errors = errors
    this.retryAfter = retryAfter
  }
}

let onUnauthorized: () => void = () => {}
export function setUnauthorizedHandler(f: () => void) { onUnauthorized = f }

export async function api<T>(path: string, opts: { method?: string; body?: unknown; noDay?: boolean } = {}): Promise<T> {
  const url = new URL(API_BASE + '/api' + path, window.location.origin)
  if (viewDay && !opts.noDay) url.searchParams.set('ngay', viewDay)
  const headers: Record<string, string> = {}
  const tok = tokenStore.get()
  if (tok) headers.authorization = 'Bearer ' + tok
  if (opts.body !== undefined) headers['content-type'] = 'application/json'
  const r = await fetch(url, { method: opts.method || (opts.body !== undefined ? 'POST' : 'GET'), headers, body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined })
  const data = await r.json().catch(() => null)
  if (!r.ok) {
    if (r.status === 401 && !path.startsWith('/auth/login')) onUnauthorized()
    const d = data?.detail
    let msg = 'Có lỗi, thử lại sau.'
    let errors: Record<string, string> | undefined
    if (typeof d === 'string') msg = d
    else if (d?.message) { msg = d.message; errors = d.errors }
    else if (Array.isArray(d)) msg = 'Dữ liệu gửi lên chưa đúng: ' + d.map((x: { loc?: string[]; msg?: string }) => `${(x.loc || []).slice(-1)[0]} ${x.msg}`).join('; ')
    const ra = Number(r.headers.get('retry-after'))
    throw new ApiError(r.status, msg, errors, ra > 0 ? ra : undefined)
  }
  return data as T
}
