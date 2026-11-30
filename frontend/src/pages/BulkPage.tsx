// Cộng ngày hàng loạt (quản lý): theo khoảng ngày đang học, hoặc dán danh sách mã.
import { Alert, Button, Card, Checkbox, Grid, Group, NumberInput, SegmentedControl, Select, SimpleGrid, Stack, Table, Text, TextInput, Textarea, Title } from '@mantine/core'
import { DateInput } from '@mantine/dates'
import { useDebouncedValue } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { useState } from 'react'
import { useBatches, usePreview, useWrite } from '../api/hooks'
import type { EnrollmentSummary } from '../api/types'
import { Empty, PersonLine } from '../components/bits'
import { fmt, fmtS, isoOf } from '../lib/format'
import { useSession } from '../session'

const toDate = (iso: string | null | undefined) => (iso ? new Date(iso + 'T00:00:00') : null)
interface BulkOut { error: string; count: number; days: number | null; rows: (EnrollmentSummary & { end: string | null; endNew: string | null })[]; dup: number; missing: string[]; inactive: string[] }

export function BulkPage() {
  const { meta } = useSession()
  const kinds = Object.keys(meta?.extraKinds || {})
  const [f, setF] = useState({ kind: 'Nghỉ lễ', days: null as number | null, reason: '', mode: 'range' as 'range' | 'codes', from: meta?.today ?? null, to: meta?.today ?? null, packages: ['20W', '12W', '8W'], skipReserved: false, codes: '' })
  const [df] = useDebouncedValue(f, 300)
  const pv = usePreview<BulkOut>(['bulk'], '/bulk/check', df)
  const apply = useWrite<void, { count: number }>(() => ({ path: '/bulk', body: f }), { ok: (r) => `Đã cộng ${f.days} ngày cho ${r.count} hồ sơ.` })
  const batches = useBatches()
  const undo = useWrite<number, { count: number }>((id) => ({ path: `/bulk/${id}/undo` }), { ok: (r) => `Đã hoàn tác cho ${r.count} hồ sơ.` })
  const k = pv.data
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p })
  const ready = k && !k.error && k.count > 0 && f.days && f.days >= 1 && f.reason.trim()

  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>Cộng ngày hàng loạt</Title>
        <Text c="dimmed">VD: nghỉ Tết, Pancake lỗi mấy ngày… Cộng cho mọi khoá đang chạy trong khoảng ngày, hoặc theo danh sách mã.</Text>
      </div>
      <Grid gutter="lg">
        <Grid.Col span={{ base: 12, md: 5 }}>
          <Card>
            <Stack gap="sm">
              <SimpleGrid cols={2}>
                <Select label="Loại" value={f.kind} onChange={(v) => set({ kind: v || f.kind })} data={kinds} allowDeselect={false} />
                <NumberInput label="Số ngày" min={1} max={365} value={f.days ?? ''} onChange={(v) => set({ days: typeof v === 'number' ? v : null })} />
              </SimpleGrid>
              <TextInput label="Lý do" placeholder={meta?.extraKinds[f.kind]} value={f.reason} onChange={(e) => set({ reason: e.currentTarget.value })} />
              <SegmentedControl value={f.mode} onChange={(v) => set({ mode: v as 'range' | 'codes' })} data={[{ value: 'range', label: 'Theo khoảng ngày' }, { value: 'codes', label: 'Theo danh sách mã' }]} />
              {f.mode === 'range' ? (
                <>
                  <SimpleGrid cols={2}>
                    <DateInput label="Từ ngày" valueFormat="DD/MM/YYYY" value={toDate(f.from)} onChange={(d) => set({ from: isoOf(d) })} />
                    <DateInput label="Đến ngày" valueFormat="DD/MM/YYYY" value={toDate(f.to)} onChange={(d) => set({ to: isoOf(d) })} />
                  </SimpleGrid>
                  <Checkbox.Group label="Gói" value={f.packages} onChange={(v) => set({ packages: v })}>
                    <Group mt={4}>{['20W', '12W', '8W'].map((p) => <Checkbox key={p} value={p} label={p} />)}</Group>
                  </Checkbox.Group>
                  <Checkbox label="Bỏ qua người đang bảo lưu trong khoảng này" checked={f.skipReserved} onChange={(e) => set({ skipReserved: e.currentTarget.checked })} />
                </>
              ) : (
                <Textarea label="Danh sách mã khoá" description="Mỗi dòng một mã, hoặc cách nhau bằng dấu phẩy" autosize minRows={5} value={f.codes} onChange={(e) => set({ codes: e.currentTarget.value })} />
              )}
              <Button size="md" color="orange" disabled={!ready} loading={apply.isPending}
                onClick={() => modals.openConfirmModal({
                  title: 'Cộng ngày hàng loạt',
                  children: <Text fz="sm">Cộng <b>{f.days} ngày</b> {f.kind.toLowerCase()} cho <b>{k?.count} hồ sơ</b>? Có thể hoàn tác cả đợt sau.</Text>,
                  labels: { confirm: 'Cộng ngày', cancel: 'Thôi' },
                  onConfirm: () => apply.mutate(),
                })}>
                Cộng cho {k?.count ?? 0} hồ sơ
              </Button>
            </Stack>
          </Card>
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 7 }}>
          <Card>
            <Title order={4} mb="sm">Sẽ cộng cho {k?.count ?? 0} hồ sơ</Title>
            {k?.error && <Alert color="red" variant="light" mb="sm">{k.error}</Alert>}
            {!!k?.missing.length && <Alert color="yellow" variant="light" mb="sm">Không thấy mã: {k.missing.join(', ')}</Alert>}
            {!!k?.inactive.length && <Alert color="gray" variant="light" mb="sm">Bỏ qua (không còn chạy): {k.inactive.join(', ')}</Alert>}
            {!!k?.dup && <Text fz="xs" c="dimmed" mb="sm">{k.dup} mã bị trùng đã gộp.</Text>}
            {!k?.rows.length ? <Empty>Chưa có hồ sơ nào khớp.</Empty> : (
              <Table fz="sm" verticalSpacing={4}><Table.Tbody>
                {k.rows.map((r) => (
                  <Table.Tr key={r.id}>
                    <Table.Td><PersonLine e={r} /></Table.Td>
                    <Table.Td w={150} c="dimmed">{fmt(r.end)}{r.endNew ? ` → ${fmt(r.endNew)}` : ''}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody></Table>
            )}
            {k && k.count > k.rows.length && <Text fz="xs" c="dimmed" mt="xs">… và {k.count - k.rows.length} hồ sơ nữa.</Text>}
          </Card>
        </Grid.Col>
      </Grid>
      <Card>
        <Title order={4} mb="sm">Các đợt đã cộng</Title>
        {!batches.data?.length ? <Empty>Chưa cộng đợt nào trên web.</Empty> : (
          <Table fz="sm"><Table.Tbody>
            {batches.data.map((b) => (
              <Table.Tr key={b.id}>
                <Table.Td>{fmtS(b.on)}</Table.Td>
                <Table.Td>+{b.days} ngày {b.kind.toLowerCase()}</Table.Td>
                <Table.Td>{b.reason}</Table.Td>
                <Table.Td>{b.count} hồ sơ</Table.Td>
                <Table.Td c="dimmed">{b.by.split(' · ')[0]}</Table.Td>
                <Table.Td ta="right">
                  <Button size="compact-xs" variant="subtle" color="red" onClick={() => modals.openConfirmModal({
                    title: 'Hoàn tác đợt cộng ngày', children: <Text fz="sm">Bỏ {b.days} ngày đã cộng cho {b.count} hồ sơ?</Text>,
                    labels: { confirm: 'Hoàn tác', cancel: 'Thôi' }, confirmProps: { color: 'red' }, onConfirm: () => undo.mutate(b.id),
                  })}>Hoàn tác</Button>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody></Table>
        )}
      </Card>
    </Stack>
  )
}
