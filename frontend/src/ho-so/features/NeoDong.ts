// Neo dòng khi vẽ lại Việc hôm nay, theo bản gốc 01/12/2026 (neoDong): thầy báo trang "giật giật kéo dần lên".
// Mỗi lần dữ liệu đổi (máy đọc xong tin của một người, file Trợ lý đổi…) cả mục được vẽ lại, dòng phía trên cao thêm / thấp bớt
// nên chỗ đang xem bị trôi. Giữ DÒNG đang nằm đầu màn hình: vẽ lại xong đưa dòng đó về đúng chỗ cũ.
// Dòng cần neo mang thuộc tính data-neo (khoá riêng của dòng).
import { useLayoutEffect, useRef } from 'react'

type Neo = { k: string; top: number } | null

function timNeo(): Neo {
  for (const y of [90, 150, 220, 300]) {
    const e = document.elementFromPoint(Math.min(innerWidth - 40, innerWidth / 2), y)
    const r = e?.closest('.row[data-neo]') as HTMLElement | null
    if (r?.dataset.neo) return { k: r.dataset.neo, top: r.getBoundingClientRect().top }
  }
  return null
}

/** Gọi trong component vẽ danh sách; `dau` đổi = dữ liệu mới (vd lúc tải lại) */
export function useNeoDong(dau: unknown) {
  const cu = useRef<unknown>(dau)
  const neo = useRef<{ n: Neo; y0: number } | null>(null)
  // chụp vị trí ngay lúc dữ liệu đổi, trước khi React ghi DOM mới
  if (cu.current !== dau) {
    cu.current = dau
    neo.current = typeof window !== 'undefined' && scrollY > 40 ? { n: timNeo(), y0: scrollY } : null
  }
  useLayoutEffect(() => {
    const x = neo.current
    neo.current = null
    if (!x?.n) return
    const r = [...document.querySelectorAll<HTMLElement>('.row[data-neo]')].find((e) => e.dataset.neo === x.n!.k)
    if (r) { const d = r.getBoundingClientRect().top - x.n.top; if (Math.abs(d) > 1) scrollBy(0, d) }
    else if (scrollY !== x.y0) scrollTo(0, x.y0)
  })
}
