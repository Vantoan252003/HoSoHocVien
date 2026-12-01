// Khung chung sau khi đăng nhập, giống bản gốc: thanh trên → dải thông báo → hàng tab → nội dung tab.
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTabs } from './api'
import { useSession } from '../core/session'
import { ROLE_TABS, TABS, tabOfPath, type TabKey } from './tabs'
import { ThongBao } from '../core/shell/ThongBao'
import { TIN_HE_THONG } from '../core/shell/tinHeThong'
import { useCuonToiTab } from '../core/shell/useCuonToiTab'
import { TopBar } from './TopBar'
import { GuiViecCSKH } from './tro-ly/GuiViecCSKH'
import { NhanTuPancake } from './tro-ly/NhanTuPancake'
import { DongBoThe } from './tro-ly/DongBoThe'
import { useTroLy } from '../core/tro-ly/useTroLy'
import { HoiNhanh } from './features/HoiNhanh'

function TabRow({ cur }: { cur: TabKey | undefined }) {
  const { role } = useSession()
  const nav = useNavigate()
  const counts = useTabs().data
  const hangTab = useCuonToiTab<HTMLDivElement>(cur)
  return (
    <div ref={hangTab} className="seg sub-seg" role="tablist">
      {ROLE_TABS[role].map((k) => {
        const t = TABS[k]
        const n = counts?.[k]
        return (
          <button key={k} type="button" role="tab" aria-selected={cur === k} className={cur === k ? 'on' : ''} data-mau={t.mau} onClick={() => nav(t.path)}>
            {t.label}
            {n ? <span className={'n-tab' + (k === 'viec' ? ' gap' : '')}>{n}</span> : null}
          </button>
        )
      })}
    </div>
  )
}

export function AppLayout() {
  const loc = useLocation()
  const tab = tabOfPath(loc.pathname)
  const { co: troLy } = useTroLy()
  return (
    <>
      {troLy && <GuiViecCSKH />}
      {troLy && <DongBoThe />}
      <NhanTuPancake />
      <TopBar />
      <ThongBao heThong={TIN_HE_THONG} daDangNhap />
      <main className="wrap">
        <TabRow cur={tab} />
        <div id="view" data-mau={tab ? TABS[tab].mau : undefined}>
          <Outlet />
        </div>
      </main>
      <HoiNhanh />
    </>
  )
}
