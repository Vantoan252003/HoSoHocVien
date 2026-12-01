// Hỏi nhanh: y chang botNut / #bot của bản gốc (demo/ho-so-hoc-vien-thu.html).
// Nút tròn góc dưới phải (phím tắt "/"), khung chat; câu trả lời do máy chủ của web này tính (backend/app/ho_so/bot.py),
// không dùng AI, không gửi dữ liệu đi đâu. Nút trong câu trả lời mang data-act / data-bot như bản gốc.
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../core/api/client'
import { useSession } from '../../core/session'
import { TABS, type TabKey } from '../tabs'

interface Tin { ai: 'ban' | 'bot'; html: string }

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

export function HoiNhanh() {
  const { role } = useSession()
  const nav = useNavigate()
  const [mo, datMo] = useState(false)
  const [ls, datLs] = useState<Tin[]>([])
  const lsRef = useRef<HTMLDivElement>(null)
  const oRef = useRef<HTMLInputElement>(null)
  const nutRef = useRef<HTMLButtonElement>(null)

  const them = (...m: Tin[]) => datLs((x) => [...x, ...m].slice(-60))
  const goi = useCallback(async (body: Record<string, unknown>) => {
    try { return (await api<{ html: string }>('/hoi-nhanh', { body: { ...body, vai: role } })).html } catch { return 'Có lỗi khi tra. Thử lại hoặc hỏi cách khác.' }
  }, [role])

  const hoi = async (q: string) => {
    q = q.trim(); if (!q) return
    them({ ai: 'ban', html: esc(q) })
    them({ ai: 'bot', html: await goi({ q }) })
  }

  const moKhung = useCallback(async (m: boolean) => {
    datMo(m)
    if (m) {
      setTimeout(() => oRef.current?.focus(), 0)
      if (!ls.length) { const h = await goi({}); datLs((x) => (x.length ? x : [{ ai: 'bot', html: h }])) }
    } else setTimeout(() => nutRef.current?.focus(), 0)
  }, [ls.length, goi])

  // đổi vai (Quản lý xem thử vai khác) thì bắt đầu lại như bản gốc lúc đăng nhập lại
  useEffect(() => { datLs([]) }, [role])
  useEffect(() => { const el = lsRef.current; if (el) el.scrollTop = el.scrollHeight }, [ls, mo])

  // Phím "/" ở bất kỳ trang nào: mở Hỏi nhanh, con trỏ đặt sẵn (trừ lúc đang gõ trong ô)
  useEffect(() => {
    const f = (ev: KeyboardEvent) => {
      if (ev.key !== '/' || ev.ctrlKey || ev.metaKey || ev.altKey) return
      const t = ev.target as HTMLElement | null
      if (t?.closest?.('input,textarea,select,[contenteditable="true"]')) return
      ev.preventDefault()
      if (mo) oRef.current?.focus(); else moKhung(true)
    }
    document.addEventListener('keydown', f)
    return () => document.removeEventListener('keydown', f)
  }, [mo, moKhung])

  const bam = async (ev: React.MouseEvent) => {
    const t = ev.target as HTMLElement
    const b = t.closest<HTMLElement>('[data-bot]')
    if (b) {
      const k = b.dataset.bot
      if (k === 'hoi') hoi(b.dataset.v || '')
      else if (k === 'them') {
        const id = Number(b.dataset.id)
        const cu = new RegExp('<button class="chip" data-bot="them" data-id="' + id + '">.*?</button>')
        const txt = b.textContent || ''
        const h = await goi({ them: id })
        datLs((x) => [...x.map((m) => ({ ...m, html: m.html.replace(cu, '') })), { ai: 'ban' as const, html: esc(txt) }, { ai: 'bot' as const, html: h }].slice(-60))
      } else if (k === 'the') them({ ai: 'bot', html: await goi({ the: Number(b.dataset.g) }) })
      return
    }
    const a = t.closest<HTMLElement>('[data-act]')
    if (!a) return
    const d = a.dataset
    if (d.act === 'xem' && d.sid) nav(`/hoc-vien/${d.sid}`)
    else if (d.act === 'tab' && d.v && d.v in TABS) nav(TABS[d.v as TabKey].path)
    else if (d.act === 'dibl' && d.ma) nav(`/bao-luu?ma=${encodeURIComponent(d.ma)}`)
    else if (d.act === 'dighgh' && d.id) nav(`/ho-so-moi?gia-han=${d.id}&hv=${d.sid}`)
    if (innerWidth < 700) setTimeout(() => moKhung(false), 0) // điện thoại: bấm đi trang khác thì thu khung chat
  }

  return (
    <>
      <button ref={nutRef} id="botNut" className="bot-nut" type="button" title="Phím tắt: /" aria-keyshortcuts="/" aria-controls="bot" aria-expanded={mo} onClick={() => moKhung(!mo)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>
        Hỏi nhanh<kbd className="bot-kbd" aria-hidden="true">/</kbd>
      </button>
      <section id="bot" className="bot" role="dialog" aria-label="Hỏi nhanh" hidden={!mo} onKeyDown={(ev) => { if (ev.key === 'Escape') moKhung(false) }} onClick={bam}>
        <div className="bot-dau">
          <div><b>Hỏi nhanh</b><div className="meta">Chạy trên máy này, không gửi dữ liệu đi đâu</div></div>
          <button className="bot-x" type="button" aria-label="Đóng" onClick={() => moKhung(false)}>×</button>
        </div>
        <div ref={lsRef} className="bot-ls" aria-live="polite">
          {ls.map((m, i) => <div key={i} className={`bot-m ${m.ai === 'ban' ? 'ban' : 'tra'}`} dangerouslySetInnerHTML={{ __html: m.html }} />)}
        </div>
        <form className="bot-f" onSubmit={(ev) => { ev.preventDefault(); const o = oRef.current; if (o) { hoi(o.value); o.value = '' } }}>
          <input ref={oRef} autoComplete="off" placeholder="Mã khoá, tên, hoặc câu hỏi…" aria-label="Câu hỏi" />
          <button className="btn" type="submit">Gửi</button>
        </form>
      </section>
    </>
  )
}
