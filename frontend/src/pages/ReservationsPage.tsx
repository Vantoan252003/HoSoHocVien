// Bảo lưu (giáo viên): đề xuất từ tin nhắn Pancake học viên xin bảo lưu.
import { Badge, Button, Card, Group, Paper, Stack, Tabs, Text, Title } from '@mantine/core'
import { useState } from 'react'
import { useStudent, useSuggestions, useWrite } from '../api/hooks'
import type { Suggestion } from '../api/types'
import { Empty, Loading, PancakeLink, PersonLine } from '../components/bits'
import { ReservationModal } from '../features/StudentModals'
import { fmt, fmtS } from '../lib/format'

function AddRes({ sid, eid, onClose }: { sid: number; eid: number; onClose: () => void }) {
  const q = useStudent(sid)
  const h = q.data?.enrollments.find((e) => e.id === eid)
  if (!h) return null
  return <ReservationModal h={h} opened onClose={onClose} />
}

function Item({ s, kind, onAdd }: { s: Suggestion; kind: string; onAdd: (s: Suggestion) => void }) {
  const dismiss = useWrite<void>(() => ({ path: `/suggestions/${encodeURIComponent(s.conv)}/${kind === 'bo' ? 'restore' : 'dismiss'}` }), { ok: kind === 'bo' ? 'Đã đưa lại vào danh sách.' : 'Đã ẩn đề xuất.' })
  return (
    <Paper withBorder p="sm" radius="md">
      <Stack gap={6}>
        {s.enrollment ? <PersonLine e={s.enrollment} right={<PancakeLink conv={s.conv} />} /> : <PancakeLink conv={s.conv} />}
        {s.messages.map((m, i) => (
          <Group key={i} gap="xs" wrap="nowrap" align="flex-start">
            <Text fz="xs" c="dimmed" w={78} style={{ flex: 'none' }} pt={2}>{m.t || fmtS(m.day)}</Text>
            <Text fz="sm" className="pre-wrap" style={{ flex: 1, borderLeft: `3px solid var(--mantine-color-${m.nhom === 'lon' ? 'orange' : m.nhom === 'ban' ? 'gray' : 'violet'}-5)`, paddingLeft: 8 }}>
              {m.cau}
            </Text>
          </Group>
        ))}
        {s.block && <Text fz="xs" c="orange">Không thêm được: {s.block}.</Text>}
        <Group gap="xs" justify="flex-end">
          {kind !== 'bo' && kind !== 'xong' && !s.block && s.enrollment && <Button size="xs" color="violet" onClick={() => onAdd(s)}>Thêm bảo lưu</Button>}
          <Button size="xs" variant="subtle" color="gray" loading={dismiss.isPending} onClick={() => dismiss.mutate()}>{kind === 'bo' ? 'Đưa lại' : 'Không phải xin bảo lưu'}</Button>
        </Group>
      </Stack>
    </Paper>
  )
}

const KINDS: { key: keyof Pick<import('../api/types').Suggestions, 'xin' | 'lon' | 'ban' | 'khong' | 'xong' | 'bo'>; label: string; hint: string }[] = [
  { key: 'xin', label: 'Xin bảo lưu', hint: 'Học viên nhắn rõ muốn bảo lưu.' },
  { key: 'lon', label: 'Lớn / ốm / đi xa', hint: 'Có dấu hiệu cần nghỉ, chưa nói chữ bảo lưu.' },
  { key: 'ban', label: 'Bận', hint: 'Chỉ nói bận, xem lại trước khi thêm.' },
  { key: 'khong', label: 'Không thêm được', hint: 'Máy thấy luật chặn (gói không bảo lưu, hết hạn…).' },
  { key: 'xong', label: 'GV đã xử lý', hint: 'Giáo viên đã trả lời là đã bảo lưu.' },
  { key: 'bo', label: 'Đã ẩn', hint: 'Đề xuất bị bấm “Không phải xin bảo lưu”.' },
]

export function ReservationsPage() {
  const q = useSuggestions()
  const [add, setAdd] = useState<Suggestion | null>(null)
  if (q.isLoading) return <Loading />
  const d = q.data
  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>Bảo lưu</Title>
        <Text c="dimmed">{d ? `Máy đọc tin Pancake ${d.days} ngày gần nhất, lúc ${fmt(d.read)}. Bấm “Thêm bảo lưu” để chốt ngày.` : 'Chưa có dữ liệu đọc Pancake.'}</Text>
      </div>
      {!d ? <Card><Empty>Chưa có đề xuất nào.</Empty></Card> : (
        <Card>
          <Tabs defaultValue="xin" variant="outline">
            <Tabs.List>
              {KINDS.map((k) => <Tabs.Tab key={k.key} value={k.key} rightSection={<Badge size="xs" variant="light" color={k.key === 'xin' ? 'violet' : 'gray'}>{d[k.key].length}</Badge>}>{k.label}</Tabs.Tab>)}
            </Tabs.List>
            {KINDS.map((k) => (
              <Tabs.Panel key={k.key} value={k.key} pt="md">
                <Text fz="xs" c="dimmed" mb="sm">{k.hint}{k.key === 'xin' && d.hidden ? ` · ${d.hidden} đề xuất đã có bảo lưu nên ẩn.` : ''}</Text>
                {d[k.key].length === 0 ? <Empty>Không có.</Empty> : <Stack gap="sm">{d[k.key].map((s) => <Item key={s.conv} s={s} kind={k.key} onAdd={setAdd} />)}</Stack>}
              </Tabs.Panel>
            ))}
          </Tabs>
        </Card>
      )}
      {add?.enrollment && <AddRes sid={add.enrollment.studentId} eid={add.enrollment.id} onClose={() => setAdd(null)} />}
    </Stack>
  )
}
