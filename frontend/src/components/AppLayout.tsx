import { ActionIcon, AppShell, Avatar, Badge, Burger, Button, Group, Menu, ScrollArea, Stack, Text, Tooltip, UnstyledButton, useComputedColorScheme, useMantineColorScheme } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { IconCalendarEvent, IconChevronLeft, IconChevronRight, IconLogout, IconMoon, IconSun, IconUserCog } from '@tabler/icons-react'
import dayjs from 'dayjs'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useTabs } from '../api/hooks'
import type { Role } from '../api/types'
import { fmtDow, ROLE_LABEL } from '../lib/format'
import { useSession } from '../session'
import { SearchBox } from './SearchBox'
import classes from './AppLayout.module.css'

export interface TabDef { key: string; path: string; label: string; count?: string }

export const TABS: Record<string, TabDef> = {
  viec: { key: 'viec', path: '/viec', label: 'Việc hôm nay', count: 'viec' },
  duyet: { key: 'duyet', path: '/duyet', label: 'Chờ duyệt', count: 'duyet' },
  bl: { key: 'bl', path: '/bao-luu', label: 'Bảo lưu', count: 'bl' },
  moi: { key: 'moi', path: '/ho-so-moi', label: 'Hồ sơ mới' },
  hv: { key: 'hv', path: '/hoc-vien', label: 'Học viên' },
  tq: { key: 'tq', path: '/tong-quan', label: 'Tổng quan' },
  cong: { key: 'cong', path: '/cong-ngay', label: 'Cộng ngày' },
  ns: { key: 'ns', path: '/nhan-su', label: 'Nhân sự' },
}

export const ROLE_TABS: Record<Role, string[]> = {
  cskh: ['viec', 'tq', 'moi', 'hv'],
  gv: ['moi', 'bl', 'hv'],
  sales: ['moi', 'hv'],
  ql: ['duyet', 'cong', 'moi', 'hv', 'tq', 'ns'],
}

function DayControl() {
  const { meta, day, setDay } = useSession()
  if (!meta?.allowDateTravel) return null
  const cur = day || meta.realToday
  const move = (n: number) => {
    const d = dayjs(cur).add(n, 'day').format('YYYY-MM-DD')
    setDay(d === meta.realToday ? null : d)
  }
  return (
    <Group gap={4} wrap="nowrap">
      <ActionIcon variant="subtle" color="gray" onClick={() => move(-1)} aria-label="Lùi một ngày"><IconChevronLeft size={16} /></ActionIcon>
      <Tooltip label={day ? 'Đang xem thử một ngày khác. Bấm để về hôm nay.' : 'Hôm nay'}>
        <Button size="compact-sm" variant={day ? 'filled' : 'light'} color={day ? 'orange' : 'gray'} leftSection={<IconCalendarEvent size={14} />} onClick={() => setDay(null)}>
          {fmtDow(cur)}
        </Button>
      </Tooltip>
      <ActionIcon variant="subtle" color="gray" onClick={() => move(1)} aria-label="Tới một ngày"><IconChevronRight size={16} /></ActionIcon>
    </Group>
  )
}

function UserMenu() {
  const { user, role, setRole, isQl, logout } = useSession()
  const { setColorScheme } = useMantineColorScheme()
  const scheme = useComputedColorScheme('light')
  if (!user) return null
  return (
    <Menu position="bottom-end" width={230} shadow="md">
      <Menu.Target>
        <UnstyledButton className={classes.user}>
          <Group gap={8} wrap="nowrap">
            <Avatar color="reu" radius="xl" size={30}>{user.name.split(' ').slice(-1)[0][0]}</Avatar>
            <div className={classes.userText}>
              <Text fz="sm" fw={600} lh={1.1}>{user.name}</Text>
              <Text fz={11} c="dimmed" lh={1.1}>{ROLE_LABEL[user.role]}{isQl && role !== 'ql' ? ` · đang xem như ${ROLE_LABEL[role]}` : ''}</Text>
            </div>
          </Group>
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown>
        {isQl && (
          <>
            <Menu.Label>Xem giao diện như</Menu.Label>
            {(['ql', 'gv', 'cskh', 'sales'] as Role[]).map((r) => (
              <Menu.Item key={r} leftSection={<IconUserCog size={15} />} onClick={() => setRole(r)} rightSection={role === r ? <Badge size="xs">đang xem</Badge> : null}>
                {ROLE_LABEL[r]}
              </Menu.Item>
            ))}
            <Menu.Divider />
          </>
        )}
        <Menu.Item leftSection={scheme === 'dark' ? <IconSun size={15} /> : <IconMoon size={15} />} onClick={() => setColorScheme(scheme === 'dark' ? 'light' : 'dark')}>
          {scheme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
        </Menu.Item>
        <Menu.Item color="red" leftSection={<IconLogout size={15} />} onClick={logout}>Đăng xuất</Menu.Item>
      </Menu.Dropdown>
    </Menu>
  )
}

export function AppLayout() {
  const { role } = useSession()
  const tabs = useTabs()
  const [opened, { toggle, close }] = useDisclosure()
  const loc = useLocation()
  const list = ROLE_TABS[role].map((k) => TABS[k])

  const links = list.map((t) => {
    const n = t.count ? tabs.data?.[t.count] : undefined
    return (
      <NavLink key={t.key} to={t.path} onClick={close} className={({ isActive }) => classes.tab + (isActive || (t.key === 'hv' && loc.pathname.startsWith('/hoc-vien')) ? ' ' + classes.active : '')}>
        {t.label}
        {n ? <Badge size="xs" circle={n < 10} color={t.key === 'viec' ? 'red' : 'orange'} variant="filled" ml={6}>{n}</Badge> : null}
      </NavLink>
    )
  })

  return (
    <AppShell header={{ height: 60 }} navbar={{ width: 240, breakpoint: 'md', collapsed: { desktop: true, mobile: !opened } }} padding="md">
      <AppShell.Header className={classes.header}>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="lg" wrap="nowrap">
            <Burger opened={opened} onClick={toggle} hiddenFrom="md" size="sm" />
            <Group gap={8} wrap="nowrap">
              <div className={classes.logo}>HS</div>
              <Text fw={700} visibleFrom="sm" style={{ whiteSpace: 'nowrap' }}>Hồ sơ học viên</Text>
            </Group>
            <Group gap={2} visibleFrom="md" wrap="nowrap">{links}</Group>
          </Group>
          <Group gap="sm" wrap="nowrap">
            <div className={classes.search}><SearchBox w={280} /></div>
            <DayControl />
            <UserMenu />
          </Group>
        </Group>
      </AppShell.Header>
      <AppShell.Navbar p="sm">
        <ScrollArea>
          <Stack gap={4}>
            <SearchBox w="100%" />
            {links}
          </Stack>
        </ScrollArea>
      </AppShell.Navbar>
      <AppShell.Main className={classes.main}>
        <div className={classes.container}><Outlet /></div>
      </AppShell.Main>
    </AppShell>
  )
}
