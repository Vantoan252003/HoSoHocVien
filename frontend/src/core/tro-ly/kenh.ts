// Kênh nói chuyện với tiện ích Trợ lý: tin nhắn trong trang (window.postMessage), chỉ nhận tin từ chính trang này.
// Không giữ dữ liệu, không gọi mạng: tiện ích lo phần chuyển về máy chủ Trợ lý (127.0.0.1:8787).
import type { KetQua, TinGuiDi, TinHoi, TinNhan } from './tin'

type Tho = { type?: unknown; id?: unknown; kq?: unknown } & Record<string, unknown>

/** Chờ tối đa như tiện ích (background.js tự ngắt sau 150 giây) */
const CHO_TOI_DA = 150_000

export function gui<K extends keyof TinGuiDi>(type: K, noiDung: TinGuiDi[K]): void {
  window.postMessage({ type, ...noiDung }, location.origin)
}

export function nghe<K extends keyof TinNhan>(type: K, xuLy: (tin: TinNhan[K]) => void): () => void {
  const f = (e: MessageEvent<Tho>) => {
    if (e.source !== window || e.origin !== location.origin || e.data?.type !== type) return
    xuLy(e.data as unknown as TinNhan[K])
  }
  window.addEventListener('message', f)
  return () => window.removeEventListener('message', f)
}

/** Gửi lệnh rồi chờ tin `<tên>-kq` cùng id. Không có tiện ích hoặc quá giờ thì trả `{ loi }`, không ném lỗi. */
export function hoi<K extends keyof TinHoi>(type: K, noiDung: TinHoi[K], cho: { ms?: number; loi?: string } = {}): Promise<KetQua> {
  const id = crypto.randomUUID()
  return new Promise((xong) => {
    const het = window.setTimeout(() => { bo(); xong({ loi: cho.loi || 'Chờ quá 2,5 phút chưa có kết quả. Bấm thử lại.' }) }, cho.ms || CHO_TOI_DA)
    const f = (e: MessageEvent<Tho>) => {
      if (e.source !== window || e.data?.type !== type + '-kq' || e.data.id !== id) return
      bo()
      xong((e.data.kq as KetQua) || { loi: 'Không có trả lời' })
    }
    const bo = () => { window.clearTimeout(het); window.removeEventListener('message', f) }
    window.addEventListener('message', f)
    window.postMessage({ type, id, ...noiDung }, location.origin)
  })
}
