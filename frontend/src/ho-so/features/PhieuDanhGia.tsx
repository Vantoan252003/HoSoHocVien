// 30/11 thầy: phiếu đánh giá cuối khoá (máy chủ Trợ lý tự viết ngày trước hết hạn, cất ở phieu/<mã>).
// Có phiếu ⇒ hiện ẢNH xem trước (bấm mở to), nút Chép ảnh để dán vào Pancake (Cmd+V). Chưa có ⇒ ghi ngày máy sẽ tạo.
// Ảnh lấy qua máy chủ có kèm mã đăng nhập, nên tải về thành ảnh tạm trong trình duyệt.
import { useEffect, useState } from 'react'
import { tokenStore } from '../../core/api/client'
import { bao } from '../../core/components/GocUi'
import { fmtS } from '../../core/lib/format'

export interface Phieu { done: boolean; code: string; pages?: number; test?: boolean; v?: string; makeOn?: string; none?: boolean }

const duong = (code: string, duoi: string, v?: string) => '/api/phieu/' + encodeURIComponent(code + duoi) + (v ? '?v=' + encodeURIComponent(v) : '')

async function taiBlob(u: string): Promise<Blob> {
  const tok = tokenStore.get()
  const r = await fetch(u, { headers: tok ? { authorization: 'Bearer ' + tok } : {} })
  if (!r.ok) throw new Error('loi')
  return r.blob()
}

function useAnh(u: string) {
  const [src, datSrc] = useState<string | null>(null)
  useEffect(() => {
    let huy = false, url: string | null = null
    taiBlob(u).then((b) => { if (huy) return; url = URL.createObjectURL(b); datSrc(url) }).catch(() => {})
    return () => { huy = true; if (url) URL.revokeObjectURL(url) }
  }, [u])
  return src
}

async function moTo(u: string) {
  const w = window.open('', '_blank')
  try { const b = await taiBlob(u); const x = URL.createObjectURL(b); if (w) w.location.href = x; else window.open(x, '_blank') } catch { w?.close(); bao('Chưa mở được phiếu, thử lại.') }
}

async function chepAnh(u: string) {
  try {
    const b = await taiBlob(u)
    await navigator.clipboard.write([new ClipboardItem({ [b.type || 'image/png']: b })])
    bao('Đã chép ảnh. Vào Pancake bấm Cmd+V để dán.')
  } catch { bao('Máy này không chép được ảnh, bấm vào ảnh rồi lưu về.') }
}

function Trang({ u, i, n }: { u: string; i: number; n: number }) {
  const src = useAnh(u)
  return (
    <figure>
      <a href={u} onClick={(e) => { e.preventDefault(); moTo(u) }} title="Xem to">
        {src ? <img src={src} alt={`Phiếu đánh giá trang ${i + 1}`} /> : <img alt="" />}
      </a>
      <figcaption><button className="lk" onClick={() => chepAnh(u)}>Chép ảnh {n > 1 ? i + 1 : ''}</button></figcaption>
    </figure>
  )
}

export function NutPhieu({ p }: { p: Phieu | null | undefined }) {
  if (!p) return null
  if (p.none) return <span className="meta">Không có phiếu: trả bài quá thưa</span>
  if (!p.done) return p.makeOn ? <span className="meta">Phiếu đánh giá · tạo ngày {fmtS(p.makeOn)}</span> : null
  const n = p.pages || 0
  if (!n) return <a className="lk" href="#" onClick={(e) => { e.preventDefault(); moTo(duong(p.code, '.html', p.v)) }}><b>Xem phiếu đánh giá</b></a>
  return (
    <div className="pd">
      <div className="pd-ds">{Array.from({ length: n }, (_, i) => <Trang key={i} u={duong(p.code, `-${i + 1}.png`, p.v)} i={i} n={n} />)}</div>
      <div className="meta">Phiếu đánh giá{p.test ? ' (bản thử)' : ''} · <a className="lk" href="#" onClick={(e) => { e.preventDefault(); moTo(duong(p.code, '.pdf', p.v)) }}>PDF</a></div>
    </div>
  )
}

export const DongPhieu = ({ p }: { p: Phieu | null | undefined }) => (p && (p.done || p.makeOn || p.none) ? <div className="td-phieu"><NutPhieu p={p} /></div> : null)
