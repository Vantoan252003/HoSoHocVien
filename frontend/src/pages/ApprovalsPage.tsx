// Chờ duyệt (quản lý): bảo lưu vượt 90 ngày, đề nghị cộng ngày, đề nghị xoá hồ sơ.
import { Accordion, Alert, Badge, Button, Card, Group, Paper, Stack, Table, Text, Title } from '@mantine/core'
import { useState } from 'react'
import { useApprovals, useWrite } from '../api/hooks'
import { Empty, Loading, PersonLine } from '../components/bits'
import { ReasonModal } from '../features/StudentModals'
import { fmt, fmtS } from '../lib/format'

type Reject = { path: string; title: string } | null

export function ApprovalsPage() {
  const q = useApprovals()
  const [rej, setRej] = useState<Reject>(null)
  const approve = useWrite<string>((path) => ({ path }), { ok: 'Đã duyệt.' })
  const reject = useWrite<{ path: string; reason: string }>((v) => ({ path: v.path, body: { reason: v.reason } }), { ok: 'Đã không duyệt.' })
  const rejectDel = useWrite<string>((path) => ({ path }), { ok: 'Đã không duyệt xoá.' })
  if (!q.data) return <Loading />
  const d = q.data
  const total = d.reservations.length + d.requests.length + d.deletions.length

  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>Chờ duyệt</Title>
        <Text c="dimmed">{total ? `${total} việc chờ quản lý.` : 'Không có gì chờ duyệt.'}</Text>
      </div>

      <Card>
        <Title order={4} mb="sm">Bảo lưu vượt quyền <Badge ml={4}>{d.reservations.length}</Badge></Title>
        {d.reservations.length === 0 ? <Empty>Không có.</Empty> : (
          <Stack gap="sm">
            {d.reservations.map((r) => (
              <Paper key={r.id} withBorder p="sm" radius="md">
                <PersonLine e={r.enrollment} />
                <Text fz="sm" mt={4}>Đợt {r.index}: {fmtS(r.s)} → {fmtS(r.e)} · <b>{r.days} ngày</b> · tổng {r.used} → <b>{r.after}</b> ngày</Text>
                <Text fz="sm" c="dimmed">Lý do: {r.reason || '—'} · {r.by?.split(' · ')[0]} gửi {fmtS(r.on)} · hết hạn {fmt(r.endOld)} → {fmt(r.endNew)}</Text>
                <Group justify="flex-end" gap="xs" mt="xs">
                  <Button size="xs" variant="default" onClick={() => setRej({ path: `/reservations/${r.id}/reject`, title: `Không duyệt bảo lưu ${r.enrollment.code}` })}>Không duyệt</Button>
                  <Button size="xs" loading={approve.isPending} onClick={() => approve.mutate(`/reservations/${r.id}/approve`)}>Duyệt</Button>
                </Group>
              </Paper>
            ))}
          </Stack>
        )}
      </Card>

      <Card>
        <Title order={4} mb="sm">Đề nghị cộng ngày <Badge ml={4}>{d.requests.length}</Badge></Title>
        {d.requests.length === 0 ? <Empty>Không có.</Empty> : (
          <Stack gap="sm">
            {d.requests.map((r) => (
              <Paper key={r.id} withBorder p="sm" radius="md">
                <PersonLine e={r.enrollment} />
                <Text fz="sm" mt={4}><b>+{r.days} ngày</b> {r.kind.toLowerCase()} · {r.reason}</Text>
                <Text fz="sm" c="dimmed">{r.by.split(' · ')[0]} gửi {fmtS(r.on)}{r.edited ? ` (sửa ${fmtS(r.edited)})` : ''} · hết hạn {fmt(r.endOld)} → {fmt(r.endNew)}</Text>
                <Group justify="flex-end" gap="xs" mt="xs">
                  <Button size="xs" variant="default" onClick={() => setRej({ path: `/requests/${r.id}/reject`, title: `Không duyệt cộng ngày ${r.enrollment.code}` })}>Không duyệt</Button>
                  <Button size="xs" loading={approve.isPending} onClick={() => approve.mutate(`/requests/${r.id}/approve`)}>Duyệt</Button>
                </Group>
              </Paper>
            ))}
          </Stack>
        )}
      </Card>

      <Card>
        <Title order={4} mb="sm">Đề nghị xoá hồ sơ <Badge ml={4} color="red">{d.deletions.length}</Badge></Title>
        {d.deletions.length === 0 ? <Empty>Không có.</Empty> : (
          <Stack gap="sm">
            {d.deletions.map((r) => (
              <Paper key={r.id} withBorder p="sm" radius="md">
                <PersonLine e={r.enrollment} />
                <Text fz="sm" mt={4}>{r.regLabel} · {r.range}</Text>
                <Text fz="sm" c="dimmed">Lý do: {r.reason} · {r.by.split(' · ')[0]} gửi {fmtS(r.on)}</Text>
                {r.warnings.map((w, i) => <Alert key={i} color="yellow" variant="light" mt={6} p="xs">{w}</Alert>)}
                <Group justify="flex-end" gap="xs" mt="xs">
                  <Button size="xs" variant="default" loading={rejectDel.isPending} onClick={() => rejectDel.mutate(`/deletion-requests/${r.id}/reject`)}>Không duyệt</Button>
                  <Button size="xs" color="red" loading={approve.isPending} onClick={() => approve.mutate(`/deletion-requests/${r.id}/approve`)}>Xoá hồ sơ</Button>
                </Group>
              </Paper>
            ))}
          </Stack>
        )}
      </Card>

      {d.over.length > 0 && (
        <Accordion variant="contained" radius="lg">
          <Accordion.Item value="over">
            <Accordion.Control><Text fw={600}>Đã bảo lưu quá 90 ngày từ sheet cũ · {d.over.length} hồ sơ</Text><Text fz="xs" c="dimmed">Chỉ để xem, không cần duyệt.</Text></Accordion.Control>
            <Accordion.Panel>
              <Table fz="sm" verticalSpacing={4}><Table.Tbody>
                {d.over.map((o) => (
                  <Table.Tr key={o.enrollment.id}>
                    <Table.Td><PersonLine e={o.enrollment} /></Table.Td>
                    <Table.Td w={120}>{o.used} ngày · {o.count} đợt</Table.Td>
                    <Table.Td c="dimmed">{o.note}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody></Table>
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>
      )}

      {rej && (
        <ReasonModal opened onClose={() => setRej(null)} title={rej.title} confirm="Không duyệt" loading={reject.isPending}
          onConfirm={(reason) => reject.mutate({ path: rej.path, reason }, { onSuccess: () => setRej(null) })} />
      )}
    </Stack>
  )
}
