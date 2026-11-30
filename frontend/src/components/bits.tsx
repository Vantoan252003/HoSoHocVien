// Mảnh giao diện dùng chung.
import { Anchor, Badge, Center, Group, Loader, Stack, Text, ThemeIcon, Tooltip } from '@mantine/core'
import { IconExternalLink, IconInbox } from '@tabler/icons-react'
import { Link } from 'react-router-dom'
import type { EnrollmentSummary, Tone } from '../api/types'
import { pancakeUrl, TONE_COLOR } from '../lib/format'
import type { ReactNode } from 'react'

export function StatusBadge({ status, tone, size = 'sm' }: { status: string; tone: Tone; size?: string }) {
  return (
    <Badge color={TONE_COLOR[tone] || 'gray'} size={size} variant="light" style={{ textTransform: 'none' }}>
      {status}
    </Badge>
  )
}

export function CodeTag({ code }: { code: string }) {
  return (
    <Text span ff="monospace" fz="xs" fw={600} c="dimmed">
      {code}
    </Text>
  )
}

/** Tên học viên bấm được (mở trang học viên) + mã khoá + trạng thái */
export function PersonLine({ e, right, showStatus = true }: { e: EnrollmentSummary; right?: ReactNode; showStatus?: boolean }) {
  return (
    <Group gap="xs" wrap="nowrap" justify="space-between" w="100%">
      <Group gap={8} wrap="nowrap" style={{ minWidth: 0 }}>
        <Anchor component={Link} to={`/hoc-vien/${e.studentId}`} fw={600} c="var(--mantine-color-text)" truncate>
          {e.fb || '(chưa có tên)'}
        </Anchor>
        <CodeTag code={e.code} />
        <Badge size="xs" color="gray" variant="outline">{e.goi}</Badge>
        {showStatus && <StatusBadge status={e.status} tone={e.tone} size="xs" />}
      </Group>
      {right}
    </Group>
  )
}

export function PancakeLink({ conv, label = 'Pancake' }: { conv?: string | null; label?: string }) {
  if (!conv) return (
    <Tooltip label="Chưa nối được hội thoại Pancake"><Text fz="xs" c="dimmed">Chưa có Pancake</Text></Tooltip>
  )
  return (
    <Anchor href={pancakeUrl(conv)} target="_blank" rel="noreferrer" fz="xs">
      <Group gap={3} wrap="nowrap">{label}<IconExternalLink size={12} /></Group>
    </Anchor>
  )
}

export function Loading({ label = 'Đang tải…' }: { label?: string }) {
  return (
    <Center py={60}>
      <Group gap="sm"><Loader size="sm" /><Text c="dimmed">{label}</Text></Group>
    </Center>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <Stack align="center" gap={6} py="xl">
      <ThemeIcon variant="light" color="gray" size="lg" radius="xl"><IconInbox size={18} /></ThemeIcon>
      <Text c="dimmed" fz="sm" ta="center">{children}</Text>
    </Stack>
  )
}

export function Stat({ label, value, hint, color }: { label: string; value: ReactNode; hint?: ReactNode; color?: string }) {
  return (
    <Stack gap={2}>
      <Text fz="xs" c="dimmed" tt="uppercase" fw={600} lts={0.4}>{label}</Text>
      <Text fz={26} fw={700} c={color} lh={1.1}>{value}</Text>
      {hint && <Text fz="xs" c="dimmed">{hint}</Text>}
    </Stack>
  )
}
