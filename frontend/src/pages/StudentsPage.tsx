import { Badge, Card, Group, Pagination, ScrollArea, Select, SimpleGrid, Stack, Table, Text, TextInput, Title, UnstyledButton } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { IconSearch } from '@tabler/icons-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStudents } from '../api/hooks'
import { CodeTag, Loading, PancakeLink, Stat, StatusBadge } from '../components/bits'
import { fmt } from '../lib/format'

const PER = 50

export function StudentsPage() {
  const [q, setQ] = useState('')
  const [dq] = useDebouncedValue(q, 250)
  const [status, setStatus] = useState('all')
  const [goi, setGoi] = useState('all')
  const [course, setCourse] = useState('all')
  const [sort, setSort] = useState('het')
  const [page, setPage] = useState(1)
  const nav = useNavigate()
  const r = useStudents({ q: dq, status, goi, course, sort, offset: (page - 1) * PER, limit: PER })
  const d = r.data
  const reset = <T,>(f: (v: T) => void) => (v: T) => { f(v); setPage(1) }

  if (!d) return <Loading />
  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={2}>Học viên</Title>
          <Text c="dimmed">{d.total.toLocaleString('vi')} người · mỗi người một dòng, gộp mọi lần đăng ký</Text>
        </div>
      </Group>

      <SimpleGrid cols={{ base: 2, sm: 4, lg: 8 }} spacing="sm">
        {d.counts.map((c) => (
          <Card key={c.status} padding="sm" style={{ cursor: 'pointer', outline: status === c.status ? '2px solid var(--mantine-color-reu-5)' : undefined }}
            onClick={() => reset(setStatus)(status === c.status ? 'all' : c.status)}>
            <Text fz="xs" c="dimmed" fw={600} truncate>{c.status}</Text>
            <Text fz={22} fw={700}>{c.n.toLocaleString('vi')}</Text>
          </Card>
        ))}
        <Card padding="sm">
          <Stat label="Tỉ lệ gia hạn" value={`${d.renewalRate.pct}%`} hint={`${d.renewalRate.yes.toLocaleString('vi')} có · ${d.renewalRate.no.toLocaleString('vi')} không`} />
        </Card>
      </SimpleGrid>

      <Card padding="md">
        <Group gap="sm" mb="md" wrap="wrap">
          <TextInput leftSection={<IconSearch size={16} />} placeholder="Tìm mã khoá, tên, Gmail, SĐT…" value={q} onChange={(e) => { setQ(e.currentTarget.value); setPage(1) }} w={300} />
          <Select w={180} value={status} onChange={(v) => reset(setStatus)(v || 'all')} allowDeselect={false}
            data={[{ value: 'all', label: 'Mọi trạng thái' }, ...d.counts.map((c) => ({ value: c.status, label: `${c.status} (${c.n})` }))]} />
          <Select w={120} value={goi} onChange={(v) => reset(setGoi)(v || 'all')} allowDeselect={false} data={[{ value: 'all', label: 'Mọi gói' }, '20W', '12W', '8W']} />
          <Select w={180} value={course} onChange={(v) => reset(setCourse)(v || 'all')} allowDeselect={false} data={[{ value: 'all', label: 'Mọi khoá' }, ...d.courses]} />
          <Select w={170} value={sort} onChange={(v) => setSort(v || 'het')} allowDeselect={false}
            data={[{ value: 'het', label: 'Sắp hết hạn trước' }, { value: 'moi', label: 'Đăng ký mới nhất' }, { value: 'ten', label: 'Theo tên A–Z' }]} />
          <Text fz="sm" c="dimmed" ml="auto">{d.matched.toLocaleString('vi')} kết quả</Text>
        </Group>
        <ScrollArea>
          <Table highlightOnHover verticalSpacing="sm" miw={860} fz="sm" style={{ opacity: r.isFetching ? 0.6 : 1 }}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Học viên</Table.Th>
                <Table.Th>Gói / khoá</Table.Th>
                <Table.Th>Trạng thái</Table.Th>
                <Table.Th>Hết hạn</Table.Th>
                <Table.Th>Bảo lưu</Table.Th>
                <Table.Th>Lần ĐK</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {d.rows.map((p) => (
                <Table.Tr key={p.studentId} style={{ cursor: 'pointer' }} onClick={() => nav(`/hoc-vien/${p.studentId}`)}>
                  <Table.Td>
                    <UnstyledButton>
                      <Group gap={6} wrap="nowrap"><Text fw={600} fz="sm">{p.fb}</Text><CodeTag code={p.code} /></Group>
                      <Text fz="xs" c="dimmed">{p.gmail}</Text>
                    </UnstyledButton>
                  </Table.Td>
                  <Table.Td><Badge variant="outline" color="gray" size="sm">{p.goi}</Badge> <Text span fz="xs" c="dimmed">{p.course || ''}</Text></Table.Td>
                  <Table.Td><StatusBadge status={p.status} tone={p.tone} /></Table.Td>
                  <Table.Td>{fmt(p.end)}{p.remaining != null && <Text fz="xs" c={p.remaining <= 7 ? 'red' : 'dimmed'}>còn {p.remaining} ngày</Text>}</Table.Td>
                  <Table.Td>{p.goi === '20W' ? p.res : '—'}</Table.Td>
                  <Table.Td>{p.regCount}</Table.Td>
                  <Table.Td onClick={(e) => e.stopPropagation()}><PancakeLink conv={p.pancake?.conv} /></Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </ScrollArea>
        {d.matched > PER && <Group justify="center" mt="md"><Pagination total={Math.ceil(d.matched / PER)} value={page} onChange={setPage} /></Group>}
      </Card>
    </Stack>
  )
}
