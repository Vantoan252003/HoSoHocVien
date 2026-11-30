import { ActionIcon, Alert, Anchor, Badge, Button, Card, Divider, Grid, Group, Menu, SegmentedControl, SimpleGrid, Stack, Table, Tabs, Text, Textarea, Timeline, Title, Tooltip } from '@mantine/core'
import { IconArrowLeft, IconCalendarPlus, IconDots, IconEdit, IconMail, IconPencil, IconPlus, IconRefresh, IconTrash, IconClockPlus } from '@tabler/icons-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useStudent, useWrite } from '../api/hooks'
import type { EnrollmentDetail, PersonDetail, ReservationView } from '../api/types'
import { CodeTag, Empty, Loading, PancakeLink, Stat, StatusBadge } from '../components/bits'
import { EditModal, ExtraModal, GmailModal, ReasonModal, ReservationModal } from '../features/StudentModals'
import { fmt, fmtS, TONE_COLOR } from '../lib/format'
import { XUNG } from '../lib/messages'
import { useSession } from '../session'

type Dialog =
  | { t: 'edit' | 'gmail' | 'res' | 'extra' | 'delete'; h: EnrollmentDetail }
  | { t: 'resEdit' | 'resDelete'; h: EnrollmentDetail; r: ReservationView }
  | { t: 'reqEdit'; h: EnrollmentDetail; req: { id: number; kind: string; days: number; reason: string } }
  | null

function Header({ d }: { d: PersonDetail }) {
  const s = d.student
  const setSal = useWrite<string>((v) => ({ path: `/students/${s.id}/salutation`, body: { value: v } }), { ok: 'Đã lưu xưng hô.' })
  return (
    <Card>
      <Group justify="space-between" align="flex-start" wrap="wrap" gap="md">
        <Stack gap={4}>
          <Group gap="sm"><Title order={2}>{s.fb}</Title><StatusBadge status={s.status} tone={s.tone} size="md" /></Group>
          <Group gap="md" fz="sm" c="dimmed">
            {s.fullName && <Text fz="sm">{s.fullName}</Text>}
            <Text fz="sm" className="mono">{s.gmail || 'chưa có Gmail'}</Text>
            {s.phones.length > 0 && <Text fz="sm">{s.phones.join(' · ')}</Text>}
            <PancakeLink conv={s.pancake?.conv} label={s.pancake?.name ? `Pancake: ${s.pancake.name}` : 'Pancake'} />
          </Group>
          <Group gap="xs" mt={4}>
            <Text fz="xs" c="dimmed">Xưng hô:</Text>
            <SegmentedControl size="xs" value={s.salutation || ''} onChange={(v) => setSal.mutate(v)} data={XUNG.map((x) => ({ value: x, label: x }))} />
            <Badge color={s.video === 'on' ? 'teal' : s.video === 'off' ? 'gray' : 'gray'} variant="dot">
              Video: {s.video === 'on' ? 'đang có quyền' : s.video === 'off' ? 'đã gỡ quyền' : 'chưa cấp'}
            </Badge>
          </Group>
        </Stack>
        <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xl">
          <Stat label="Khoá hiện tại" value={<CodeTag code={d.cards.code} />} hint={`${d.cards.goi} · ${d.cards.course || 'chưa ghi khoá'}`} />
          <Stat label="Hết hạn" value={<Text fz={20} fw={700}>{fmt(d.cards.end)}</Text>} hint={d.cards.remaining != null ? `còn ${d.cards.remaining} ngày` : d.cards.sd ? undefined : 'chưa kích hoạt'} />
          <Stat label="Bắt đầu" value={<Text fz={20} fw={700}>{fmt(d.cards.sd)}</Text>} />
          <Stat label="Số lần đăng ký" value={d.cards.regCount} hint={`lần đầu ${fmt(d.cards.firstReg)}`} />
        </SimpleGrid>
      </Group>
    </Card>
  )
}

function EnrollmentPanel({ h, open }: { h: EnrollmentDetail; open: (d: Dialog) => void }) {
  const { role, isQl, meta } = useSession()
  const nav = useNavigate()
  const isGv = role === 'gv' || role === 'ql'
  const withdraw = useWrite<number>((id) => ({ path: `/requests/${id}/withdraw` }), { ok: 'Đã thu hồi đề nghị.' })
  const delExtra = useWrite<number>((id) => ({ path: `/extra-days/${id}/delete` }), { ok: 'Đã bỏ ngày cộng.' })
  const info: [string, React.ReactNode][] = [
    ['Loại', h.regLabel],
    ['Gói', `${h.goi} · ${h.pkgDays} ngày`],
    ['Khoá', h.course || '—'],
    ['Lộ trình', h.studyPath || '—'],
    ['Ngày đăng ký', fmt(h.rd)],
    ['Bắt đầu học', h.sd ? fmt(h.sd) : 'Chưa kích hoạt'],
    ['Hết hạn', <b key="e">{fmt(h.end)}</b>],
    ['Gmail', <span key="g" className="mono">{h.gmail || '—'}</span>],
    ['SĐT', h.phone || '—'],
    ['Họ tên', h.fullName || '—'],
    ['Gia hạn', h.renewal.result ? <Tooltip key="r" label={h.renewal.why} multiline w={300}><Badge color={h.renewal.result === 'Đã gia hạn' ? 'teal' : 'gray'}>{h.renewal.result}</Badge></Tooltip> : '—'],
    ['Nguồn', h.createdVia === 'web' ? 'Tạo trên web' : 'Sheet cũ'],
  ]
  return (
    <Stack gap="md" pt="md">
      {h.deletion && <Alert color="red" variant="light" title="Đang chờ quản lý duyệt xoá">Đề nghị của {h.deletion.by} ngày {fmt(h.deletion.on)}: {h.deletion.reason}</Alert>}
      <Group gap="xs">
        <Button size="xs" variant="light" leftSection={<IconEdit size={14} />} onClick={() => open({ t: 'edit', h })}>Sửa hồ sơ</Button>
        {isGv && <Button size="xs" variant="light" leftSection={<IconMail size={14} />} onClick={() => open({ t: 'gmail', h })}>Đổi Gmail</Button>}
        {isGv && h.allowRes && <Button size="xs" variant="light" color="violet" leftSection={<IconCalendarPlus size={14} />} onClick={() => open({ t: 'res', h })}>Thêm bảo lưu</Button>}
        <Button size="xs" variant="light" color="orange" leftSection={<IconClockPlus size={14} />} onClick={() => open({ t: 'extra', h })}>{isQl ? 'Cộng ngày' : 'Đề nghị cộng ngày'}</Button>
        {h.current && <Button size="xs" variant="light" color="teal" leftSection={<IconRefresh size={14} />} onClick={() => nav(`/ho-so-moi?gia-han=${h.id}&hv=${h.studentId}`)}>Gia hạn</Button>}
        {!h.deletion && (
          <Menu position="bottom-end">
            <Menu.Target><ActionIcon variant="subtle" color="gray"><IconDots size={16} /></ActionIcon></Menu.Target>
            <Menu.Dropdown><Menu.Item color="red" leftSection={<IconTrash size={14} />} onClick={() => open({ t: 'delete', h })}>Đề nghị xoá hồ sơ</Menu.Item></Menu.Dropdown>
          </Menu>
        )}
      </Group>

      <SimpleGrid cols={{ base: 2, sm: 3, md: 4 }} spacing="sm" verticalSpacing="xs">
        {info.map(([k, v]) => (
          <div key={k}><Text fz="xs" c="dimmed">{k}</Text><Text fz="sm" component="div">{v}</Text></div>
        ))}
      </SimpleGrid>
      {h.legacyBook && <Text fz="xs" c="dimmed">Sổ cũ: {h.legacyBook}</Text>}

      <Grid>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <Text fw={600} fz="sm" mb={6}>Ngày được cộng <Text span c="dimmed" fz="xs">(tổng +{h.extraTotal})</Text></Text>
          {h.bonusRows.length === 0 ? <Text fz="sm" c="dimmed">Không có.</Text> : (
            <Table fz="sm" verticalSpacing={4}><Table.Tbody>
              {h.bonusRows.map((b, i) => (
                <Table.Tr key={i}>
                  <Table.Td>{b.kind}</Table.Td>
                  <Table.Td c="dimmed">{b.note}{b.batch ? ' · hàng loạt' : ''}{b.on ? ` · ${fmtS(b.on)}` : ''}</Table.Td>
                  <Table.Td ta="right" fw={600}>+{b.days}</Table.Td>
                  <Table.Td w={30}>{isQl && b.web && b.id && !b.batch && (
                    <ActionIcon size="sm" variant="subtle" color="red" onClick={() => delExtra.mutate(b.id!)}><IconTrash size={13} /></ActionIcon>
                  )}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody></Table>
          )}
          {h.requests.length > 0 && (
            <Stack gap={6} mt="sm">
              {h.requests.map((r) => (
                <Alert key={r.id} color={r.status === 'rejected' ? 'red' : 'yellow'} variant="light" p="xs">
                  <Group justify="space-between" wrap="nowrap">
                    <Text fz="sm">
                      {r.status === 'rejected' ? 'Không duyệt' : 'Chờ duyệt'}: +{r.days} ngày {r.kind.toLowerCase()} ({r.reason}) · {r.by.split(' · ')[0]} {fmtS(r.on)}
                      {r.rejectReason ? ` · lý do: ${r.rejectReason}` : ''}
                    </Text>
                    {r.mine && r.status === 'pending' && (
                      <Group gap={4} wrap="nowrap">
                        <Button size="compact-xs" variant="subtle" onClick={() => open({ t: 'reqEdit', h, req: r })}>Sửa</Button>
                        <Button size="compact-xs" variant="subtle" color="red" onClick={() => withdraw.mutate(r.id)}>Thu hồi</Button>
                      </Group>
                    )}
                  </Group>
                </Alert>
              ))}
            </Stack>
          )}
        </Grid.Col>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <Text fw={600} fz="sm" mb={6}>Bảo lưu {h.allowRes && <Text span c={h.resUsed > (meta?.resMax ?? 90) ? 'red' : 'dimmed'} fz="xs">(đã dùng {h.resUsed}/{h.resMax} ngày)</Text>}</Text>
          {!h.allowRes ? <Text fz="sm" c="dimmed">Gói {h.goi} không có bảo lưu.</Text> : h.reservations.length === 0 ? <Text fz="sm" c="dimmed">Chưa bảo lưu lần nào.</Text> : (
            <Table fz="sm" verticalSpacing={4}><Table.Tbody>
              {h.reservations.map((r) => (
                <Table.Tr key={r.id}>
                  <Table.Td>Đợt {r.index}</Table.Td>
                  <Table.Td>{fmtS(r.s)} → {fmtS(r.e)}</Table.Td>
                  <Table.Td>{r.days} ngày</Table.Td>
                  <Table.Td><Badge size="xs" color={TONE_COLOR[r.tone]}>{r.state}</Badge>{r.edited && <Text span fz="xs" c="dimmed"> · đã sửa</Text>}</Table.Td>
                  <Table.Td w={60}>
                    <Group gap={2} wrap="nowrap">
                      {!r.pending && <ActionIcon size="sm" variant="subtle" onClick={() => open({ t: 'resEdit', h, r })}><IconPencil size={13} /></ActionIcon>}
                      <ActionIcon size="sm" variant="subtle" color="red" onClick={() => open({ t: 'resDelete', h, r })}><IconTrash size={13} /></ActionIcon>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody></Table>
          )}
        </Grid.Col>
      </Grid>
    </Stack>
  )
}

function Notes({ d }: { d: PersonDetail }) {
  const [txt, setTxt] = useState('')
  const add = useWrite<void>(() => ({ path: `/enrollments/${d.currentId}/notes`, body: { body: txt } }), { ok: 'Đã thêm ghi chú.' })
  return (
    <Card>
      <Title order={4} mb="sm">Ghi chú</Title>
      <Group align="flex-end" gap="xs" mb="md" wrap="nowrap">
        <Textarea style={{ flex: 1 }} autosize minRows={1} placeholder="Thêm ghi chú (ai cũng xem được)…" value={txt} onChange={(e) => setTxt(e.currentTarget.value)} />
        <Button leftSection={<IconPlus size={14} />} disabled={!txt.trim()} loading={add.isPending} onClick={() => add.mutate(undefined, { onSuccess: () => setTxt('') })}>Thêm</Button>
      </Group>
      {d.notes.length === 0 ? <Text fz="sm" c="dimmed">Chưa có ghi chú.</Text> : (
        <Stack gap="xs">
          {d.notes.map((n, i) => (
            <div key={i}>
              <Text fz="xs" c="dimmed">{n.author}{n.on ? ` · ${fmt(n.on)}` : ''} · {n.code}</Text>
              <Text fz="sm" className="pre-wrap">{n.body}</Text>
            </div>
          ))}
        </Stack>
      )}
      {d.gmailChanges.length > 0 && (
        <>
          <Divider my="md" label="Lịch sử đổi Gmail" labelPosition="left" />
          {d.gmailChanges.map((g, i) => (
            <Text key={i} fz="sm"><span className="mono">{g.old || '—'}</span> → <span className="mono">{g.new}</span> <Text span c="dimmed" fz="xs">· {g.reason} · {g.by.split(' · ')[0]} {fmt(g.on)}</Text></Text>
          ))}
        </>
      )}
    </Card>
  )
}

function Progress({ d }: { d: PersonDetail }) {
  if (!d.progress.length) return null
  return (
    <Card>
      <Title order={4} mb="sm">Tiến độ bài học</Title>
      <Stack gap="md">
        {d.progress.map((p) => (
          <div key={p.code}>
            <Group gap="xs" mb={4}><CodeTag code={p.code} /><Text fz="xs" c="dimmed">{p.range} · {p.curriculum} · cập nhật {p.updated}</Text></Group>
            {p.current && <Text fz="sm">Đang ở: <b>{p.current.name}</b> {p.current.loc && <Text span c="dimmed" fz="xs">({p.current.loc})</Text>}</Text>}
            <Table fz="xs" mt={4} verticalSpacing={2}><Table.Tbody>
              {p.items.map((it, i) => (
                <Table.Tr key={i}><Table.Td w={110}>{it.from === it.to ? it.from : `${it.from} → ${it.to}`}</Table.Td><Table.Td>{it.name}</Table.Td><Table.Td c="dimmed">{it.n} lần</Table.Td></Table.Tr>
              ))}
            </Table.Tbody></Table>
            {p.note && <Text fz="xs" c="dimmed" mt={4}>{p.note}</Text>}
          </div>
        ))}
      </Stack>
    </Card>
  )
}

function History({ d }: { d: PersonDetail }) {
  const [all, setAll] = useState(false)
  const items = all ? d.timeline : d.timeline.slice(0, 15)
  return (
    <Card>
      <Title order={4} mb="md">Dòng thời gian</Title>
      <Timeline bulletSize={12} lineWidth={2} active={d.timeline.findIndex((x) => !x.future)}>
        {items.map((x, i) => (
          <Timeline.Item key={i} color={x.ongoing ? 'violet' : x.future ? 'gray' : 'reu'} title={<Text fz="sm" fw={500} c={x.future ? 'dimmed' : undefined}>{x.text}</Text>}>
            <Text fz="xs" c="dimmed">{fmt(x.day)}{x.day2 ? ` → ${fmt(x.day2)}` : ''}{x.ongoing ? ' · đang diễn ra' : x.future ? ' · sắp tới' : ''}{x.pending ? ' · chờ duyệt' : ''}</Text>
          </Timeline.Item>
        ))}
      </Timeline>
      {d.timeline.length > 15 && <Anchor fz="sm" mt="sm" component="button" onClick={() => setAll(!all)}>{all ? 'Thu gọn' : `Xem cả ${d.timeline.length} mốc`}</Anchor>}
    </Card>
  )
}

export function StudentPage() {
  const sid = Number(useParams().sid)
  const q = useStudent(sid)
  const [dlg, setDlg] = useState<Dialog>(null)
  const [tab, setTab] = useState<string | null>(null)
  const nav = useNavigate()
  const delRes = useWrite<{ id: number; reason: string }>((v) => ({ path: `/reservations/${v.id}/delete`, body: { reason: v.reason } }), { ok: 'Đã xoá đợt bảo lưu.' })
  const askDel = useWrite<{ id: number; reason: string }>((v) => ({ path: `/enrollments/${v.id}/deletion-request`, body: { reason: v.reason } }), { ok: 'Đã gửi đề nghị xoá, chờ quản lý duyệt.' })

  if (q.isError) return <Card><Empty>Không thấy học viên này (có thể đã bị xoá hoặc gộp). <Anchor component={Link} to="/hoc-vien">Về danh sách</Anchor></Empty></Card>
  if (!q.data) return <Loading />
  const d = q.data
  const close = () => setDlg(null)
  const active = tab && d.enrollments.some((e) => String(e.id) === tab) ? tab : String(d.currentId)

  return (
    <Stack gap="md">
      <Group><Button variant="subtle" color="gray" size="xs" leftSection={<IconArrowLeft size={14} />} onClick={() => nav(-1)}>Quay lại</Button></Group>
      <Header d={d} />
      <Card>
        <Tabs value={active} onChange={setTab} variant="pills" radius="md">
          <Tabs.List>
            {d.enrollments.map((e) => (
              <Tabs.Tab key={e.id} value={String(e.id)}>
                <Group gap={6} wrap="nowrap"><span className="mono">{e.code}</span><Badge size="xs" color={TONE_COLOR[e.tone]}>{e.status}</Badge>{e.current && <Badge size="xs" variant="outline">hiện tại</Badge>}</Group>
              </Tabs.Tab>
            ))}
          </Tabs.List>
          {d.enrollments.map((e) => <Tabs.Panel key={e.id} value={String(e.id)}><EnrollmentPanel h={e} open={setDlg} /></Tabs.Panel>)}
        </Tabs>
      </Card>
      <Grid>
        <Grid.Col span={{ base: 12, md: 7 }}><Stack gap="md"><Notes d={d} /><Progress d={d} /></Stack></Grid.Col>
        <Grid.Col span={{ base: 12, md: 5 }}><History d={d} /></Grid.Col>
      </Grid>

      {dlg && (dlg.t === 'edit') && <EditModal h={dlg.h} opened onClose={close} />}
      {dlg && dlg.t === 'gmail' && <GmailModal h={dlg.h} opened onClose={close} />}
      {dlg && dlg.t === 'res' && <ReservationModal h={dlg.h} opened onClose={close} />}
      {dlg && dlg.t === 'resEdit' && <ReservationModal h={dlg.h} res={dlg.r} opened onClose={close} />}
      {dlg && dlg.t === 'extra' && <ExtraModal h={dlg.h} opened onClose={close} />}
      {dlg && dlg.t === 'reqEdit' && <ExtraModal h={dlg.h} request={dlg.req} opened onClose={close} />}
      {dlg && dlg.t === 'resDelete' && (
        <ReasonModal opened onClose={close} title={`Xoá bảo lưu đợt ${dlg.r.index} (${fmtS(dlg.r.s)} → ${fmtS(dlg.r.e)})`} confirm="Xoá đợt này" loading={delRes.isPending}
          onConfirm={(reason) => delRes.mutate({ id: dlg.r.id, reason }, { onSuccess: close })}>
          <Text fz="sm">Hạn học sẽ lùi lại {dlg.r.days} ngày. Việc xoá được ghi vào lịch sử.</Text>
        </ReasonModal>
      )}
      {dlg && dlg.t === 'delete' && (
        <ReasonModal opened onClose={close} title={`Đề nghị xoá hồ sơ ${dlg.h.code}`} confirm="Gửi đề nghị" loading={askDel.isPending}
          onConfirm={(reason) => askDel.mutate({ id: dlg.h.id, reason }, { onSuccess: close })}>
          <Text fz="sm">Quản lý duyệt rồi hồ sơ mới bị xoá. Mã khoá sẽ được nhả ra để dùng lại.</Text>
        </ReasonModal>
      )}
    </Stack>
  )
}
