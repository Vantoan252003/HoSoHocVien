// Tổng quan: hôm nay, 7 ngày tới, tháng này, theo trạng thái.
import { Badge, Card, Group, Modal, ScrollArea, SimpleGrid, Stack, Table, Text, Title, UnstyledButton } from '@mantine/core'
import { useState } from 'react'
import { useOverview } from '../api/hooks'
import type { EnrollmentSummary, PeopleBucket } from '../api/types'
import { Empty, Loading, PersonLine } from '../components/bits'
import { fmtDow } from '../lib/format'

function Counts({ c, pk }: { c: Record<string, number>; pk: string[] }) {
  return <Group gap={4}>{pk.map((p) => c[p] ? <Badge key={p} size="xs" variant="outline" color="gray">{p} {c[p]}</Badge> : null)}</Group>
}

export function OverviewPage() {
  const q = useOverview()
  const [show, setShow] = useState<{ title: string; people: EnrollmentSummary[]; total: number } | null>(null)
  if (!q.data) return <Loading />
  const d = q.data
  const open = (title: string, b: PeopleBucket) => b.total && setShow({ title, people: b.people, total: b.total })
  const todayCards: [string, PeopleBucket, string][] = [
    ['Đăng ký mới', d.today.new, 'teal'], ['Gia hạn', d.today.renew, 'reu'], ['Bắt đầu học', d.today.start, 'blue'], ['Hết hạn', d.today.expire, 'red'],
  ]
  const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0)

  return (
    <Stack gap="lg">
      <Title order={2}>Tổng quan</Title>
      <SimpleGrid cols={{ base: 2, md: 4 }}>
        {todayCards.map(([label, b, color]) => (
          <Card key={label} style={{ cursor: "pointer" }} onClick={() => open(`${label} hôm nay`, b)}>
            <Text fz="xs" c="dimmed" fw={600} tt="uppercase">{label} hôm nay</Text>
            <Text fz={30} fw={700} c={color}>{b.total}</Text>
            <Counts c={b.counts} pk={d.packages} />
          </Card>
        ))}
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <Card>
          <Title order={4} mb="sm">Hết hạn 7 ngày tới</Title>
          <Table fz="sm" verticalSpacing={6}><Table.Tbody>
            {d.week.map((w) => (
              <Table.Tr key={w.day} style={{ cursor: w.total ? 'pointer' : undefined }} onClick={() => open(`Hết hạn ${fmtDow(w.day)}`, w)}>
                <Table.Td w={90}>{fmtDow(w.day)}</Table.Td>
                <Table.Td><Counts c={w.counts} pk={d.packages} /></Table.Td>
                <Table.Td ta="right" fw={700}>{w.total}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody></Table>
        </Card>
        <Card>
          <Title order={4} mb="sm">Tháng này</Title>
          <Table fz="sm"><Table.Thead><Table.Tr><Table.Th /> {d.packages.map((p) => <Table.Th key={p} ta="right">{p}</Table.Th>)}<Table.Th ta="right">Tổng</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>
              <Table.Tr><Table.Td>Đăng ký mới</Table.Td>{d.packages.map((p) => <Table.Td key={p} ta="right">{d.month.new[p] || 0}</Table.Td>)}<Table.Td ta="right" fw={700}>{sum(d.month.new)}</Table.Td></Table.Tr>
              <Table.Tr><Table.Td>Gia hạn</Table.Td>{d.packages.map((p) => <Table.Td key={p} ta="right">{d.month.renew[p] || 0}</Table.Td>)}<Table.Td ta="right" fw={700}>{sum(d.month.renew)}</Table.Td></Table.Tr>
            </Table.Tbody>
          </Table>
          <Text fz="xs" c="dimmed" mt="sm">Tất cả hồ sơ: {d.packages.map((p) => `${p} ${d.all[p] || 0}`).join(' · ')}</Text>
        </Card>
      </SimpleGrid>

      <Card>
        <Title order={4} mb="sm">Theo trạng thái <Text span fz="xs" c="dimmed">(mỗi hồ sơ một dòng)</Text></Title>
        <SimpleGrid cols={{ base: 2, sm: 4, lg: 7 }}>
          {d.status.map((s) => (
            <UnstyledButton key={s.status} onClick={() => open(s.status, s)}>
              <Text fz="xs" c="dimmed" fw={600}>{s.status}</Text>
              <Text fz={22} fw={700}>{s.total.toLocaleString('vi')}</Text>
              <Counts c={s.counts} pk={d.packages} />
            </UnstyledButton>
          ))}
        </SimpleGrid>
      </Card>

      <Modal opened={!!show} onClose={() => setShow(null)} title={<Text fw={700}>{show?.title} · {show?.total}</Text>} size="lg">
        {show && (show.people.length === 0 ? <Empty>Không có ai.</Empty> : (
          <ScrollArea.Autosize mah="65vh">
            <Stack gap={6}>{show.people.map((p) => <PersonLine key={p.id} e={p} />)}</Stack>
            {show.total > show.people.length && <Text fz="xs" c="dimmed" mt="sm">Hiện {show.people.length} người đầu, xem đủ ở tab Học viên.</Text>}
          </ScrollArea.Autosize>
        ))}
      </Modal>
    </Stack>
  )
}
