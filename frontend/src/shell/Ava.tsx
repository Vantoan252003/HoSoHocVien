// Ảnh đại diện nhân sự. Chưa chọn ảnh (chọn ở Đăng ký ca) thì hiện chữ cái đầu trên nền màu, như avaCoBan của bản gốc.
const AVA_NEN = ['#cfe2ff', '#ffd8c4', '#d3efcd', '#ead8ff', '#fff0b3', '#cdecee']

const nenMacDinh = (ten: string) => AVA_NEN[[...ten].reduce((a, c) => a + c.charCodeAt(0), 0) % AVA_NEN.length]

/** "Thầy Minh" → "Minh", "CSKH 1" → "CSKH" */
function chuAva(ten: string) {
  const w = ten.replace(/^Thầy /, '').trim().split(/\s+/)
  const cuoi = w[w.length - 1] || ''
  return /^\d+$/.test(cuoi) ? w[0] : cuoi
}

export function Ava({ ten, px = 22 }: { ten: string; px?: number }) {
  return (
    <span className="ava ava-chu" aria-hidden="true" style={{ width: px, height: px, fontSize: Math.round(px * 0.44), background: nenMacDinh(ten) }}>
      {[...chuAva(ten)][0] || '?'}
    </span>
  )
}
