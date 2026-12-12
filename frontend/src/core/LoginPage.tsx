// Đăng nhập: giống renderLogin của bản gốc (một ô 6 số + nút Vào). Ô "Bản thử: mã của từng người" chỉ hiện ở bản thử (MaThu).
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ApiError } from './api/client'
import { useSession } from './session'
import { useKhoaDangNhap } from './useKhoaDangNhap'
import { MaThu } from './MaThu'
import { ThongBao } from './shell/ThongBao'
import { TIN_HE_THONG } from './shell/tinHeThong'
import { Brand, TopFrame } from './shell/Khung'

export function LoginPage() {
  const { login } = useSession()
  const [code, setCode] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  // nhập sai nhiều lần: khung lỗi đổi kiểu (err khoa), ô và nút mờ, đếm ngược như bản gốc
  const { khoa, batLoi, chu } = useKhoaDangNhap(() => setErr(''))

  useEffect(() => { if (!busy && !khoa) input.current?.focus() }, [busy, khoa])

  const submit = (e: FormEvent) => { e.preventDefault(); void thu(code) }
  // thuMaHS của bản gốc: dùng chung cho nút Vào và ô mã thử
  const thu = async (code: string) => {
    if (khoa) return
    if (!/^\d{6}$/.test(code)) { setErr('Mã gồm đủ 6 số.'); return }
    setBusy(true)
    setErr('')
    try {
      await login(code)
    } catch (x) {
      batLoi(x)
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
            <p>Mã 6 số do quản lý cấp. Mỗi người một mã, tự giữ. Dùng chung với Đăng ký ca.</p>
            <form id="dn-f" autoComplete="off" onSubmit={submit}>
              <input ref={input} className={'dn-in' + (err && !khoa ? ' sai' : '')} id="dn-ma" inputMode="numeric" maxLength={6} aria-label="Mã 6 số" placeholder="6 số"
                value={code} disabled={busy || khoa} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
              <button className="btn" type="submit" disabled={busy || khoa}>Vào</button>
            </form>
            <div className={'err' + (khoa ? ' khoa' : '')} role="alert">{chu(err)}</div>
            <p className="meta" style={{ margin: '12px 0 0' }}>Quên mã thì nhắn thầy Minh hoặc Dũng cấp mã mới.</p>
          </section>
          <MaThu loai="hs" onChon={(m) => { setCode(m); void thu(m) }} />
        </div>
      </main>
    </>
  )
}
