// Đăng nhập Đăng ký ca: giống renderLogin bản gốc (gõ đủ 6 số là tự vào). Ô "Bản thử: mã của từng người" chỉ hiện ở bản thử (MaThu).
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../core/api/client'
import { VAI_RIENG } from '../core/api/types'
import { useSession } from '../core/session'
import { useKhoaDangNhap } from '../core/useKhoaDangNhap'
import { MaThu } from '../core/MaThu'

export function CaLogin({ khongCo = false }: { khongCo?: boolean }) {
  const { login, user, logout } = useSession()
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  // nhập sai nhiều lần: ô và nút mờ, câu báo đổi kiểu (msg lock) và đếm ngược như bản gốc
  const { khoa: khoaTam, batLoi, chu } = useKhoaDangNhap(() => setMsg(''))
  useEffect(() => { if (!busy && !khongCo && !khoaTam) input.current?.focus() }, [busy, khongCo, khoaTam])

  const thu = async (c: string) => {
    if (khoaTam) return
    if (!/^\d{6}$/.test(c)) { setMsg('Mã gồm đủ 6 số.'); return }
    setBusy(true)
    try {
      await login(c)
    } catch (x) {
      batLoi(x)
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
          {/* ĐẸP lượt 35: Vận đơn, Kế toán không vào Đăng ký ca, cũng không có link sang Hồ sơ (giao diện riêng đang làm) */}
          <p>{user.role && VAI_RIENG[user.role] ? `Vai ${VAI_RIENG[user.role]} không dùng Đăng ký ca. Giao diện riêng đang làm.` : 'Mã này không có lịch ca ở công cụ này.'}</p>
          <p className="muted" style={{ margin: '12px 0 0' }}>{user.role && !VAI_RIENG[user.role] && <Link className="link-btn" to="/">Hồ sơ học viên →</Link>} <button className="link-btn" onClick={logout}>Đăng xuất</button></p>
        </section>
      </div>
    )
  }
  return (
    <div className="login-wrap">
      <section className="card login" aria-label="Đăng nhập">
        <h2>Nhập mã đăng nhập</h2>
        <p>Mỗi người một mã, tự giữ.</p>
        <form id="login-f" autoComplete="off" onSubmit={submit}>
          <input ref={input} className={'code-in ' + (msg && !khoaTam ? 'err' : '')} id="code" inputMode="numeric" maxLength={6} aria-label="Mã 6 số" placeholder="6 số"
            value={code} disabled={busy || khoaTam} onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '').slice(0, 6)
              setCode(v)
              if (msg) setMsg('')
              if (v.length === 6) thu(v)
            }} />
          <button className="btn pri" type="submit" disabled={busy || khoaTam}>Vào</button>
        </form>
        <div className={'msg ' + (khoaTam ? 'lock' : '')} id="login-msg" role="alert">{chu(msg)}</div>
        <p className="muted" style={{ margin: '12px 0 0' }}>Quên mã: nhắn thầy Minh hoặc Dũng.</p>
      </section>
      <MaThu loai="ca" onChon={(m) => { setCode(m); void thu(m) }} />
    </div>
  )
}
