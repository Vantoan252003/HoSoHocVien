import '@mantine/core/styles.css'
import '@mantine/dates/styles.css'
import '@mantine/notifications/styles.css'
import './core/styles/thong-bao.css'
import './core/styles/global.css'

import { MantineProvider } from '@mantine/core'
import { DatesProvider } from '@mantine/dates'
import { ModalsProvider } from '@mantine/modals'
import { Notifications } from '@mantine/notifications'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import dayjs from 'dayjs'
import 'dayjs/locale/vi'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from './App'
import { SessionProvider } from './core/session'
import { cssVariablesResolver, theme } from './core/theme'
import { TroLyProvider } from './core/tro-ly/TroLyProvider'

dayjs.locale('vi')

const qc = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: true, staleTime: 15_000, retry: 1 } },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} defaultColorScheme="auto">
      <DatesProvider settings={{ locale: 'vi', firstDayOfWeek: 1 }}>
        <QueryClientProvider client={qc}>
          <BrowserRouter>
            <TroLyProvider>
            <SessionProvider>
              <ModalsProvider labels={{ confirm: 'Đồng ý', cancel: 'Quay lại' }}>
                <Notifications position="bottom-center" limit={3} />
                <App />
              </ModalsProvider>
            </SessionProvider>
            </TroLyProvider>
          </BrowserRouter>
        </QueryClientProvider>
      </DatesProvider>
    </MantineProvider>
  </StrictMode>,
)
