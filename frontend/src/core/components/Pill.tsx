// Nhãn trạng thái tròn của bản gốc (class .pill .p-…, trong styles/goc.css).
import type { Tone } from '../../ho-so/types'

export function Pill({ tone, children }: { tone: Tone | 'acc'; children: React.ReactNode }) {
  return <span className={`pill p-${tone}`}>{children}</span>
}
