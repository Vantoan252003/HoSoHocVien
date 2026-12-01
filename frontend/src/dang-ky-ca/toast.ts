// Thanh báo nhỏ dưới giữa màn hình (#toast bản gốc): hiện 2,6 giây rồi ẩn.
type Nghe = (t: string | null) => void
let nghe: Nghe = () => {}
let hen: ReturnType<typeof setTimeout> | undefined

export function toast(t: string) {
  nghe(t)
  clearTimeout(hen)
  hen = setTimeout(() => nghe(null), 2600)
}
export function ngheToast(f: Nghe) { nghe = f }
