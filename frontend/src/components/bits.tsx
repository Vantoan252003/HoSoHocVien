// Dòng "Đang tải…" khi chờ máy chủ trả số liệu.
import { Center, Group, Loader, Text } from '@mantine/core'

export function Loading({ label = 'Đang tải…' }: { label?: string }) {
  return (
    <Center py={60}>
      <Group gap="sm"><Loader size="sm" /><Text c="dimmed">{label}</Text></Group>
    </Center>
  )
}
