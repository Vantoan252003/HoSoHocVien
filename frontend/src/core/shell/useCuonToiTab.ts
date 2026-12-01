// Điện thoại: hàng tab dài hơn màn hình thì cuộn ngang bên trong. Đổi tab là tự cuộn cho tab đang chọn
// lọt vào tầm nhìn (chỉ cuộn hàng tab, trang không nhảy). Dùng cho cả Hồ sơ và Đăng ký ca.
// Tab hay số đếm trên tab tải sau làm hàng tab dài thêm, nên có gì đổi là canh lại.
import { useEffect, useRef } from 'react'

export function useCuonToiTab<T extends HTMLElement>(cur: unknown) {
  const ref = useRef<T>(null)
  useEffect(() => {
    const box = ref.current
    if (!box) return
    const canh = () => {
      const b = box.querySelector<HTMLElement>('[aria-pressed="true"],[aria-selected="true"]')
      if (!b || box.scrollWidth <= box.clientWidth) return
      const k = box.getBoundingClientRect(), r = b.getBoundingClientRect()
      if (r.left < k.left) box.scrollLeft += r.left - k.left - 12
      else if (r.right > k.right) box.scrollLeft += r.right - k.right + 12
    }
    canh()
    // tab thêm vào sau (vai, quyền tải xong) hoặc số đếm hiện ra: canh lại
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(canh)
    const theoDoi = () => [box, ...Array.from(box.children)].forEach((c) => ro?.observe(c)) // box: xoay máy, đổi khổ
    theoDoi()
    const mo = new MutationObserver(() => { theoDoi(); canh() })
    mo.observe(box, { childList: true, subtree: true, characterData: true })
    return () => { ro?.disconnect(); mo.disconnect() }
  }, [cur])
  return ref
}
