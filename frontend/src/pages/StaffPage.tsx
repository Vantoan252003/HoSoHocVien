// Nhân sự & mã đăng nhập (quản lý). Mã chỉ hiện một lần lúc cấp lại.
import { Alert, Badge, Button, Card, CopyButton, Group, Stack, Table, Text, Title } from '@mantine/core'
import { modals } from '@mantine/modals'
import { useState } from 'react'
import { useStaff, useWrite } from '../api/hooks'
import { Loading } from '../components/bits'
import { ROLE_LABEL } from '../lib/format'

export function StaffPage() {
  const q = useStaff()
  const [shown, setShown] = useState<{ name: string; code: string } | null>(null)
  const reset = useWrite<{ id: string; name: string }, { code: string }>((v) => ({ path: `/staff/${v.id}/reset-code` }))
  if (!q.data) return <Loading />
  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>Nhân sự</Title>
        <Text c="dimmed">Mỗi người đăng nhập bằng mã 6 số riêng. Máy chỉ giữ dạng mã hoá, không xem lại được mã cũ: quên thì cấp mã mới.</Text>
      </div>
      {shown && (
        <Alert color="teal" title={`Mã mới của ${shown.name}`} withCloseButton onClose={() => setShown(null)}>
          <Group gap="sm"><Text fz={28} fw={700} className="mono" lts={4}>{shown.code}</Text>
            <CopyButton value={shown.code}>{({ copied, copy }) => <Button size="xs" variant="light" onClick={copy}>{copied ? 'Đã chép' : 'Chép'}</Button>}</CopyButton></Group>
          <Text fz="sm" mt={4}>Gửi riêng cho người đó. Đóng hộp này là không xem lại được nữa. Mã cũ đã hết dùng.</Text>
        </Alert>
      )}
      <Card>
        <Table verticalSpacing="sm" fz="sm">
          <Table.Thead><Table.Tr><Table.Th>Mã NS</Table.Th><Table.Th>Tên</Table.Th><Table.Th>Vai trên Hồ sơ</Table.Th><Table.Th>Ca</Table.Th><Table.Th /></Table.Tr></Table.Thead>
          <Table.Tbody>
            {q.data.map((p) => (
              <Table.Tr key={p.id} style={{ opacity: p.active ? 1 : 0.5 }}>
                <Table.Td className="mono">{p.id}</Table.Td>
                <Table.Td fw={600}>{p.name}</Table.Td>
                <Table.Td>{p.role ? <Badge color={p.role === 'ql' ? 'reu' : 'gray'}>{ROLE_LABEL[p.role]}</Badge> : <Text c="dimmed" fz="xs">chưa mở</Text>}</Table.Td>
                <Table.Td c="dimmed">{p.shiftRole || '—'}</Table.Td>
                <Table.Td ta="right">
                  <Button size="compact-xs" variant="subtle" onClick={() => modals.openConfirmModal({
                    title: `Cấp mã mới cho ${p.name}?`, children: <Text fz="sm">Mã cũ sẽ hết dùng, người đó bị đăng xuất.</Text>,
                    labels: { confirm: 'Cấp mã mới', cancel: 'Thôi' },
                    onConfirm: () => reset.mutate({ id: p.id, name: p.name }, { onSuccess: (r) => setShown({ name: p.name, code: r.code }) }),
                  })}>Cấp mã mới</Button>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Card>
    </Stack>
  )
}
