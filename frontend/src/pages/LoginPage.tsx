// Đăng nhập: giống renderLogin của bản gốc (một ô 6 số + nút Vào), không có ô "Bản thử: mã của từng người".
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import { useSession } from '../session'
import { ThongBao } from '../shell/ThongBao'
import { TIN_HE_THONG } from '../shell/tinHeThong'
import { Brand, TopFrame } from '../shell/TopBar'

export function LoginPage() {
  const { login } = useSession()
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => { if (!busy) input.current?.focus() }, [busy])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!/^\d{6}$/.test(code)) { setErr('Mã gồm đủ 6 số.'); return }
    setBusy(true)
    setErr('')
    try {
      await login(code)
    } catch (x) {
      setErr(x instanceof ApiError ? x.message : 'Không kết nối được máy chủ.')
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <TopFrame><Brand /></TopFrame>
      <ThongBao heThong={TIN_HE_THONG} daDangNhap={false} />
      <main className="wrap">
        <div className="dn-wrap">
          <section className="card dn" aria-label="Đăng nhập">
            <h2>Nhập mã của bạn</h2>
            <p>Mã 6 số do quản lý cấp. Mỗi người một mã, tự giữ.</p>
            <form id="dn-f" autoComplete="off" onSubmit={submit}>
              <input ref={input} className={'dn-in' + (err ? ' sai' : '')} id="dn-ma" inputMode="numeric" maxLength={6} aria-label="Mã 6 số" placeholder="6 số"
                value={code} disabled={busy} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
              <button className="btn" type="submit" disabled={busy}>Vào</button>
            </form>
            <div className="err" role="alert">{err}</div>
            <p className="meta" style={{ margin: '12px 0 0' }}>Quên mã thì nhắn thầy Minh hoặc Dũng cấp mã mới.</p>
          </section>
        </div>
      </main>
    </>
  )
}
