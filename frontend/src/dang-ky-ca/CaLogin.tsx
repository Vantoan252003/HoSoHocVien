// Đăng nhập Đăng ký ca: giống renderLogin bản gốc (gõ đủ 6 số là tự vào), không có ô "Bản thử: mã của từng người".
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../core/api/client'
import { useSession } from '../core/session'

export function CaLogin({ khongCo = false }: { khongCo?: boolean }) {
  const { login, user, logout } = useSession()
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const [khoaTam, setKhoaTam] = useState(false)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { if (!busy && !khongCo) input.current?.focus() }, [busy, khongCo])

  const thu = async (c: string) => {
    if (!/^\d{6}$/.test(c)) { setMsg('Mã gồm đủ 6 số.'); return }
    setBusy(true)
    try {
      await login(c)
    } catch (x) {
      setKhoaTam(x instanceof ApiError && x.status === 423)
      setMsg(x instanceof ApiError ? x.message : 'Không kết nối được máy chủ.')
    } finally {
      setCode('')
      setBusy(false)
    }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); thu(code) }

  if (khongCo && user) {
    return (
      <div className="login-wrap">
        <section className="card login" aria-label="Đăng nhập">
          <h2>Chào {user.name}.</h2>
          <p>Bạn không có lịch ca ở công cụ này.</p>
          <p className="muted" style={{ margin: '12px 0 0' }}>{user.role && <Link className="link-btn" to="/">Hồ sơ học viên →</Link>} <button className="link-btn" onClick={logout}>Đăng xuất</button></p>
        </section>
      </div>
    )
  }
  return (
    <div className="login-wrap">
      <section className="card login" aria-label="Đăng nhập">
        <h2>Nhập mã của bạn</h2>
        <p>Mã 6 số do quản lý cấp. Mỗi người một mã, tự giữ.</p>
        <form id="login-f" autoComplete="off" onSubmit={submit}>
          <input ref={input} className={'code-in ' + (msg && !khoaTam ? 'err' : '')} id="code" inputMode="numeric" maxLength={6} aria-label="Mã 6 số" placeholder="6 số"
            value={code} disabled={busy} onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '').slice(0, 6)
              setCode(v)
              if (msg) { setMsg(''); setKhoaTam(false) }
              if (v.length === 6) thu(v)
            }} />
          <button className="btn pri" type="submit" disabled={busy}>Vào</button>
        </form>
        <div className={'msg ' + (khoaTam ? 'lock' : '')} id="login-msg" role="alert">{msg}</div>
        <p className="muted" style={{ margin: '12px 0 0' }}>Quên mã thì nhắn thầy Minh hoặc Dũng cấp mã mới.</p>
      </section>
    </div>
  )
}
