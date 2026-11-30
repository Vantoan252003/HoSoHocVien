// Việc hôm nay của CSKH.
import { Accordion, ActionIcon, Badge, Box, Button, Card, Chip, Group, Paper, SimpleGrid, Stack, Table, Text, Title, Tooltip } from '@mantine/core'
import { IconCheck, IconCircleCheck, IconMessage, IconPlayerPause, IconArrowBackUp } from '@tabler/icons-react'
import { useMemo, useState } from 'react'
import { useTasks, useWrite } from '../api/hooks'
import type { Task, VideoItem } from '../api/types'
import { Empty, Loading, PancakeLink, PersonLine } from '../components/bits'
import { ComposeModal } from '../features/ComposeModal'
import { SearchBox } from '../components/SearchBox'
import { fmt, fmtDow, fmtS, fmtTime, LIGHT_COLOR } from '../lib/format'
import { ReasonModal } from '../features/StudentModals'
import { useSession } from '../session'

const GROUPS: { key: 'kh' | 'hoc' | 'l1' | 'l2' | 'bl'; label: string; color: string }[] = [
  { key: 'kh', label: 'Nhắc kích hoạt', color: 'grape' },
  { key: 'hoc', label: 'Nhắc học', color: 'blue' },
  { key: 'l1', label: 'Nhắc lần 1', color: 'orange' },
  { key: 'l2', label: 'Nhắc lần 2', color: 'red' },
  { key: 'bl', label: 'Hết bảo lưu', color: 'violet' },
]
const GROUP_OF: Record<string, string> = { kh: 'Nhắc kích hoạt', hoc: 'Nhắc học', l1: 'Nhắc lần 1', l2: 'Nhắc lần 2', bl: 'Hết bảo lưu' }

function LightDot({ t }: { t: Task }) {
  if (!t.light) return null
  return (
    <Tooltip label={t.light.text} withArrow>
      <Box w={10} h={10} style={{ borderRadius: 99, flex: 'none', background: `var(--mantine-color-${LIGHT_COLOR[t.light.color]}-6)`, opacity: t.light.color === 'cho' ? 0.5 : 1 }} />
    </Tooltip>
  )
}

function DoneBadge({ t }: { t: Task }) {
  const who = t.manual?.by.split(' · ')[0]
  if (t.light?.color === 'xanh') // máy thấy tin trên Pancake
    return <Tooltip label={t.light.text} multiline w={280}><Badge color="teal" leftSection={<IconCircleCheck size={12} />}>Đã hoàn thành</Badge></Tooltip>
  if (t.manual?.via === 'pancake')
    return <Badge color="teal" leftSection={<IconCircleCheck size={12} />}>Đã hoàn thành · gửi qua Trợ lý ({who})</Badge>
  if (t.manual)
    return (
      <Tooltip label="Máy chưa thấy tin trên Pancake. Thấy tin thì tự thành “Đã hoàn thành”." disabled={!t.light}>
        <Badge color="gray" variant="outline" style={{ borderStyle: 'dashed' }}
          leftSection={t.light ? <Box w={7} h={7} className="nhap-nhay" style={{ borderRadius: 99, background: 'var(--mantine-color-yellow-5)' }} /> : <IconCheck size={12} />}>
          Đã hoàn thành · {who} tự đánh dấu
        </Badge>
      </Tooltip>
    )
  return <Badge color="teal" leftSection={<IconCircleCheck size={12} />}>Đã hoàn thành{t.doneOn ? ` ${fmtS(t.doneOn)}` : ''}</Badge>
}

function TaskRow({ t, onCompose, onLeave }: { t: Task; onCompose: (t: Task) => void; onLeave: (t: Task) => void }) {
  const { role, day } = useSession()
  const canMark = role === 'cskh' || role === 'ql'
  const mark = useWrite<void, { via: string; note?: string }>(() => ({ path: '/tasks/mark', body: { enrollmentId: t.enrollment.id, key: t.key } }), { ok: (r) => r.note ? 'Đã đánh dấu. ' + r.note : 'Đã đánh dấu hoàn thành (lưu chung với Trợ lý).' })
  const undo = useWrite<void>(() => ({ path: '/tasks/undo', body: { enrollmentId: t.enrollment.id, key: t.key } }), { ok: 'Đã bỏ dấu.' })
  return (
    <Paper withBorder radius="md" p="sm" style={{ opacity: t.done ? 0.65 : 1 }}>
      <Group justify="space-between" wrap="nowrap" gap="sm">
        <Stack gap={4} style={{ minWidth: 0, flex: 1 }}>
          <PersonLine e={t.enrollment} />
          <Group gap={8} wrap="nowrap">
            <LightDot t={t} />
            <Text fz="sm" c="dimmed" truncate>
              {t.overdue && <Badge size="xs" color="red" variant="light" mr={6}>Tồn {fmtS(t.day)}</Badge>}
              {t.text}
              {t.renewal?.result && ` · ${t.renewal.result}`}
            </Text>
          </Group>
          {t.light && !t.done && <Text fz="xs" c="dimmed">{t.light.text}</Text>}
          {t.leftToday && <Text fz="xs" c="orange">Để lại hôm nay: {t.leftToday.reason} · {t.leftToday.by.split(' · ')[0]}</Text>}
        </Stack>
        <Group gap={6} wrap="nowrap">
          <PancakeLink conv={t.enrollment.pancake?.conv} />
          {!t.done && <Button size="xs" variant="light" leftSection={<IconMessage size={14} />} onClick={() => onCompose(t)}>Soạn tin</Button>}
          {t.done ? (
            <Group gap={4} wrap="nowrap">
              <DoneBadge t={t} />
              {t.manual && t.manual.via !== 'pancake' && canMark && (
                <Tooltip label="Bỏ dấu hoàn thành">
                  <ActionIcon size="sm" variant="subtle" color="gray" loading={undo.isPending} onClick={() => undo.mutate()}><IconArrowBackUp size={14} /></ActionIcon>
                </Tooltip>
              )}
            </Group>
          ) : canMark ? (
            <>
              {!day && !t.leftToday && <Button size="xs" variant="subtle" color="gray" onClick={() => onLeave(t)}>Để lại</Button>}
              <Tooltip label="Chỉ bấm khi đã gửi mà máy chưa thấy tin">
                <Button size="xs" variant="default" style={{ borderStyle: 'dashed' }} leftSection={<IconCheck size={14} />} loading={mark.isPending} onClick={() => mark.mutate()}>
                  Đánh dấu hoàn thành
                </Button>
              </Tooltip>
            </>
          ) : null}
        </Group>
      </Group>
    </Paper>
  )
}

function VideoList({ items, kind }: { items: VideoItem[]; kind: 'go' | 'give' | 'keep' }) {
  const { role } = useSession()
  const hold = useWrite<{ key: string; on: boolean }>((v) => ({ path: v.on ? '/video-holds' : '/video-holds/undo', body: { key: v.key } }))
  if (!items.length) return <Empty>Không có ai.</Empty>
  return (
    <Table verticalSpacing={6} fz="sm">
      <Table.Tbody>
        {items.map((v, i) => (
          <Table.Tr key={(v.key || '') + i} style={{ opacity: v.held ? 0.55 : 1 }}>
            <Table.Td><PersonLine e={v.enrollment} /></Table.Td>
            <Table.Td c="dimmed">{v.why}</Table.Td>
            {kind !== 'keep' && <Table.Td><Text fz="xs" className="mono">{v.gmail}</Text></Table.Td>}
            {kind !== 'keep' && (role === 'cskh' || role === 'ql') && (
              <Table.Td w={120} ta="right">
                <Button size="compact-xs" variant={v.held ? 'light' : 'subtle'} color="gray" leftSection={<IconPlayerPause size={12} />}
                  onClick={() => hold.mutate({ key: v.key!, on: !v.held })}>
                  {v.held ? 'Bỏ tạm giữ' : 'Tạm giữ'}
                </Button>
              </Table.Td>
            )}
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  )
}

function TroLyStatus() {
  const { meta } = useSession()
  const t = meta?.troLy
  if (!t?.connected) return <Badge color="gray" variant="light">Chưa nối Trợ lý</Badge>
  return (
    <Tooltip multiline w={320} label={t.server
      ? 'Đèn và dấu “Đã hoàn thành” lấy từ máy chủ Trợ lý (đọc Pancake 30 phút/lần). Dấu bấm tay lưu chung với bản cũ.'
      : 'Máy chủ Trợ lý đang tắt: vẫn xem được lần đọc gần nhất, dấu bấm tay chỉ lưu ở bản mới.'}>
      <Group gap={6}>
        <Box w={8} h={8} style={{ borderRadius: 99, background: `var(--mantine-color-${t.server ? 'teal' : 'orange'}-6)` }} />
        <Text fz="xs" c="dimmed">Trợ lý {t.server ? 'đã nối' : 'đang tắt'} · máy đọc Pancake lúc {fmtTime(t.files.xn?.luc)}</Text>
      </Group>
    </Tooltip>
  )
}

export function TasksPage() {
  const q = useTasks()
  const [filter, setFilter] = useState<string[]>([])
  const [compose, setCompose] = useState<Task | null>(null)
  const [leave, setLeave] = useState<Task | null>(null)
  const leaveW = useWrite<{ t: Task; reason: string }>((v) => ({ path: '/tasks/leave', body: { enrollmentId: v.t.enrollment.id, key: v.t.key, reason: v.reason } }), { ok: 'Đã ghi để lại hôm nay.' })
  const d = q.data

  const today = useMemo(() => (d ? GROUPS.flatMap((g) => d.groups[g.key]) : []), [d])
  if (!d) return <Loading />
  const shown = (ts: Task[]) => (filter.length ? ts.filter((t) => filter.includes(t.kind)) : ts)
  const left = today.filter((t) => !t.done).length
  const overdueLeft = d.overdue.filter((t) => !t.done).length

  return (
    <Stack gap="lg">
      <SearchBox w="100%" placeholder="Tìm học viên: mã khoá, tên Facebook, Gmail hoặc SĐT" />
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={2}>Việc hôm nay</Title>
          <Text c="dimmed">{fmtDow(d.today)} · còn {left}/{today.length} việc hôm nay{overdueLeft ? `, ${overdueLeft} việc tồn` : ''}</Text>
        </div>
        <TroLyStatus />
      </Group>

      <SimpleGrid cols={{ base: 2, sm: 3, md: 5 }} spacing="sm">
        {GROUPS.map((g) => {
          const ts = d.groups[g.key]
          const on = filter.includes(g.key)
          return (
            <Card key={g.key} padding="sm" style={{ cursor: 'pointer', outline: on ? `2px solid var(--mantine-color-${g.color}-5)` : undefined }}
              onClick={() => setFilter(on ? filter.filter((x) => x !== g.key) : [...filter, g.key])}>
              <Text fz="xs" fw={600} c={g.color} tt="uppercase" lts={0.3}>{g.label}</Text>
              <Group gap={6} align="baseline"><Text fz={26} fw={700}>{ts.filter((t) => !t.done).length}</Text><Text fz="xs" c="dimmed">/ {ts.length}</Text></Group>
            </Card>
          )
        })}
      </SimpleGrid>
      {filter.length > 0 && (
        <Chip.Group multiple value={filter} onChange={setFilter}>
          <Group gap={6}>{filter.map((k) => <Chip key={k} value={k} size="xs" checked>{GROUP_OF[k]} ✕</Chip>)}</Group>
        </Chip.Group>
      )}

      <Card>
        <Title order={4} mb="sm">Hôm nay</Title>
        {shown(today).length === 0 ? <Empty>Hôm nay không có việc nhắc nào{filter.length ? ' trong nhóm đã chọn' : ''}.</Empty> : (
          <Stack gap="md">
            {GROUPS.filter((g) => !filter.length || filter.includes(g.key)).map((g) => d.groups[g.key].length > 0 && (
              <Stack gap={6} key={g.key}>
                <Text fz="sm" fw={700} c={g.color}>{g.label} · {d.groups[g.key].length}</Text>
                {d.groups[g.key].map((t) => <TaskRow key={t.id} t={t} onCompose={setCompose} onLeave={setLeave} />)}
              </Stack>
            ))}
          </Stack>
        )}
      </Card>

      {d.overdue.length > 0 && (
        <Card>
          <Title order={4} mb="sm">Việc tồn <Text span c="dimmed" fz="sm">(7 ngày qua chưa xong)</Text></Title>
          <Stack gap={6}>{shown(d.overdue).map((t) => <TaskRow key={t.id + t.day} t={t} onCompose={setCompose} onLeave={setLeave} />)}</Stack>
        </Card>
      )}

      <Card>
        <Title order={4} mb={4}>Quyền xem video (Drive)</Title>
        <Text fz="xs" c="dimmed" mb="sm">Danh sách theo luật đã chốt. Bản này chỉ hiện việc cần làm, chưa tự cấp/gỡ quyền trên Drive.</Text>
        <Accordion variant="separated" multiple defaultValue={['go', 'give']}>
          <Accordion.Item value="give">
            <Accordion.Control>Cấp quyền <Badge ml={6} color="teal">{d.video.give.filter((v) => !v.held).length}</Badge></Accordion.Control>
            <Accordion.Panel><VideoList items={d.video.give} kind="give" /></Accordion.Panel>
          </Accordion.Item>
          <Accordion.Item value="go">
            <Accordion.Control>Gỡ quyền <Badge ml={6} color="red">{d.video.go.filter((v) => !v.held).length}</Badge></Accordion.Control>
            <Accordion.Panel><VideoList items={d.video.go} kind="go" /></Accordion.Panel>
          </Accordion.Item>
          <Accordion.Item value="keep">
            <Accordion.Control>Giữ quyền (có khoá khác đang chạy) <Badge ml={6} color="gray">{d.video.keep.length}</Badge></Accordion.Control>
            <Accordion.Panel><VideoList items={d.video.keep} kind="keep" /></Accordion.Panel>
          </Accordion.Item>
        </Accordion>
      </Card>

      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <Card>
          <Title order={4} mb="sm">Sắp hết hạn <Text span c="dimmed" fz="sm">(14 ngày tới)</Text></Title>
          {d.expiryCountdown.length === 0 ? <Empty>Không có ai.</Empty> : (
            <Table fz="sm" verticalSpacing={6}><Table.Tbody>
              {d.expiryCountdown.map((x) => (
                <Table.Tr key={x.enrollment.id}>
                  <Table.Td><PersonLine e={x.enrollment} showStatus={false} /></Table.Td>
                  <Table.Td w={90}>{fmtS(x.end)}</Table.Td>
                  <Table.Td w={90}><Badge color={x.left <= 3 ? 'red' : 'orange'} variant="light">còn {x.left} ngày</Badge></Table.Td>
                  <Table.Td w={110}>{x.renewed ? <Badge color="teal">Đã gia hạn</Badge> : x.remindedL1 ? <Badge color="gray">Đã nhắc 1</Badge> : null}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody></Table>
          )}
        </Card>
        <Card>
          <Title order={4} mb="sm">Chưa kích hoạt <Text span c="dimmed" fz="sm">(hạn 6 tháng)</Text></Title>
          {d.activationCountdown.length === 0 ? <Empty>Không ai sắp tới hạn kích hoạt.</Empty> : (
            <Table fz="sm" verticalSpacing={6}><Table.Tbody>
              {d.activationCountdown.map((x) => (
                <Table.Tr key={x.enrollment.id}>
                  <Table.Td><PersonLine e={x.enrollment} showStatus={false} /></Table.Td>
                  <Table.Td>ĐK {fmtS(x.rd)}</Table.Td>
                  <Table.Td>hạn {fmt(x.deadline)}</Table.Td>
                  <Table.Td><Badge color={x.left <= 7 ? 'red' : 'grape'} variant="light">còn {x.left} ngày</Badge></Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody></Table>
          )}
          {d.activationOverdue.length > 0 && (
            <Accordion mt="sm" variant="contained">
              <Accordion.Item value="qua">
                <Accordion.Control><Text fz="sm">Đã quá hạn kích hoạt · {d.activationOverdue.length} người</Text></Accordion.Control>
                <Accordion.Panel>
                  <Table fz="sm" verticalSpacing={4}><Table.Tbody>
                    {d.activationOverdue.map((x) => (
                      <Table.Tr key={x.enrollment.id}>
                        <Table.Td><PersonLine e={x.enrollment} showStatus={false} /></Table.Td>
                        <Table.Td c="dimmed">ĐK {fmt(x.rd)} · hạn {fmt(x.deadline)}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody></Table>
                </Accordion.Panel>
              </Accordion.Item>
            </Accordion>
          )}
        </Card>
      </SimpleGrid>

      <ComposeModal task={compose} onClose={() => setCompose(null)} />
      {leave && (
        <ReasonModal opened onClose={() => setLeave(null)} title={`Để lại hôm nay · ${leave.enrollment.fb}`} confirm="Để lại" color="orange" loading={leaveW.isPending}
          label="Vì sao để lại? (VD: học viên đang nhắn chuyện khác, hẹn mai)" onConfirm={(reason) => leaveW.mutate({ t: leave, reason }, { onSuccess: () => setLeave(null) })}>
          <Text fz="sm">Không tính là xong: người này vẫn nằm trong việc tồn ngày mai. Lý do lưu ở máy chủ Trợ lý, bản cũ cũng thấy.</Text>
        </ReasonModal>
      )}
    </Stack>
  )
}
