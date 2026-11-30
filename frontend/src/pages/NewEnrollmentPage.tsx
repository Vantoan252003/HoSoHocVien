// Tạo hồ sơ: đăng ký mới hoặc gia hạn. Máy kiểm tra từng ô và cho xem trước ngày hết hạn, mã khoá, ghi chú Pancake.
import { Alert, Anchor, Badge, Button, Card, CopyButton, Grid, Group, List, SegmentedControl, Select, SimpleGrid, Stack, Table, Text, TextInput, Title } from '@mantine/core'
import { DateInput } from '@mantine/dates'
import { useDebouncedValue } from '@mantine/hooks'
import { IconCheck, IconCopy } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMissingCodes, usePreview, useRecent, useStudent, useWrite } from '../api/hooks'
import { warnText, type CheckNew } from '../api/types'
import { PancakeLink, PersonLine, StatusBadge } from '../components/bits'
import { SearchBox } from '../components/SearchBox'
import { fmt, fmtTime, isoOf } from '../lib/format'
import { useSession } from '../session'

const toDate = (iso: string | null | undefined) => (iso ? new Date(iso + 'T00:00:00') : null)

interface Form {
  regType: 'first' | 'renewal'
  previousId: number | null
  fb: string
  gmail: string
  fullName: string
  phone: string
  goi: string
  course: string | null
  studyPath: string
  rd: string | null
  sd: string | null
}

// Khoá chưa có mã trong ghi chú Pancake (Trợ lý soát 30 phút/lần): chép dòng ghi chú, mở hội thoại, người dán và nhấn Enter.
function MissingCodesCard() {
  const q = useMissingCodes()
  const d = q.data
  if (!d || !d.rows.length) return null
  return (
    <Card style={{ borderColor: 'var(--mantine-color-yellow-5)' }}>
      <Title order={4} mb={2}>Thiếu mã trên Pancake · {d.rows.length}</Title>
      <Text fz="xs" c="dimmed" mb="sm">Trợ lý soát lúc {fmtTime(d.read)}. Chép dòng ghi chú, mở hội thoại, dán vào ô Ghi chú rồi nhấn Enter.</Text>
      <Stack gap="xs">
        {d.rows.map((r) => (
          <div key={r.id}>
            <PersonLine e={r} showStatus={false} right={<PancakeLink conv={r.conv} />} />
            <Group gap={6} wrap="nowrap" mt={2}>
              <Text fz="xs" className="mono" style={{ flex: 1 }} truncate>{r.note}</Text>
              <CopyButton value={r.note}>{({ copied, copy }) => <Button size="compact-xs" variant="light" color={copied ? 'teal' : undefined} onClick={copy}>{copied ? 'Đã chép' : 'Chép'}</Button>}</CopyButton>
            </Group>
          </div>
        ))}
      </Stack>
    </Card>
  )
}

export function NewEnrollmentPage() {
  const { meta } = useSession()
  const [sp, setSp] = useSearchParams()
  const blank = (): Form => ({ regType: 'first', previousId: null, fb: '', gmail: '', fullName: '', phone: '', goi: '20W', course: null, studyPath: '', rd: meta?.today ?? null, sd: null })
  const [f, setF] = useState<Form>(blank)
  const [prevSid, setPrevSid] = useState<number | null>(null)
  const [done, setDone] = useState<{ id: number; code: string; studentId: number; pancakeNote: string } | null>(null)
  const prev = useStudent(prevSid ?? 0)
  const recent = useRecent()

  // mở từ nút "Gia hạn" trên trang học viên
  useEffect(() => {
    const eid = Number(sp.get('gia-han')), sid = Number(sp.get('hv'))
    if (eid && sid) { setF((x) => ({ ...x, regType: 'renewal', previousId: eid })); setPrevSid(sid); setSp({}, { replace: true }) }
  }, [sp, setSp])
  // điền sẵn thông tin từ hồ sơ cũ
  useEffect(() => {
    const d = prev.data
    if (!d || f.regType !== 'renewal') return
    const h = d.enrollments.find((e) => e.id === f.previousId) || d.enrollments[0]
    setF((x) => ({ ...x, previousId: h.id, fb: h.fb, gmail: h.gmail, fullName: h.fullName, phone: h.phone, goi: h.goi, course: h.course, studyPath: h.studyPath }))
  }, [prev.data]) // eslint-disable-line react-hooks/exhaustive-deps

  const [df] = useDebouncedValue(f, 250)
  const pv = usePreview<CheckNew>(['new'], '/enrollments/check', df)
  const save = useWrite<void, { id: number; code: string; studentId: number; pancakeNote: string }>(() => ({ path: '/enrollments', body: f }), { ok: (r) => `Đã tạo hồ sơ ${r.code}.` })
  const k = pv.data
  const set = (p: Partial<Form>) => setF({ ...f, ...p })
  const err = (n: string) => (k?.errors[n] && (f as unknown as Record<string, unknown>)[n] !== '' ? k.errors[n] : undefined)

  if (done) {
    return (
      <Card maw={640} mx="auto">
        <Stack>
          <Group gap="xs"><Badge size="lg" color="teal" leftSection={<IconCheck size={14} />}>Đã tạo</Badge><Title order={3} className="mono">{done.code}</Title></Group>
          <Text fz="sm">Dán ghi chú này vào Pancake (mã khoá phải có trên Pancake):</Text>
          <Group gap="xs" wrap="nowrap">
            <TextInput style={{ flex: 1 }} readOnly value={done.pancakeNote} className="mono" />
            <CopyButton value={done.pancakeNote}>{({ copied, copy }) => <Button leftSection={<IconCopy size={14} />} color={copied ? 'teal' : undefined} onClick={copy}>{copied ? 'Đã chép' : 'Chép'}</Button>}</CopyButton>
          </Group>
          <Group>
            <Button component={Link} to={`/hoc-vien/${done.studentId}`} variant="light">Mở trang học viên</Button>
            <Button variant="default" onClick={() => { setDone(null); setF(blank()); setPrevSid(null) }}>Tạo hồ sơ khác</Button>
          </Group>
        </Stack>
      </Card>
    )
  }

  return (
    <Grid gutter="lg">
      <Grid.Col span={{ base: 12, md: 7 }}>
        <Card>
          <Stack gap="md">
            <Group justify="space-between">
              <Title order={2}>Hồ sơ mới</Title>
              <SegmentedControl value={f.regType} onChange={(v) => { set({ regType: v as Form['regType'], previousId: null }); setPrevSid(null) }}
                data={[{ value: 'first', label: 'Đăng ký lần đầu' }, { value: 'renewal', label: 'Gia hạn' }]} />
            </Group>
            {f.regType === 'renewal' && (
              <Stack gap={6}>
                <Text fz="sm" fw={600}>Học viên gia hạn</Text>
                {prev.data ? (
                  <Group justify="space-between">
                    <Group gap="xs"><Text fw={600}>{prev.data.student.fb}</Text><StatusBadge status={prev.data.student.status} tone={prev.data.student.tone} /></Group>
                    <Select size="xs" w={220} value={String(f.previousId)} allowDeselect={false} onChange={(v) => set({ previousId: Number(v) })}
                      data={prev.data.enrollments.map((e) => ({ value: String(e.id), label: `${e.code} · ${e.goi} · hết ${fmt(e.end)}` }))} />
                    <Anchor fz="xs" component="button" onClick={() => { setPrevSid(null); set({ previousId: null }) }}>Chọn người khác</Anchor>
                  </Group>
                ) : <SearchBox w="100%" placeholder="Tìm học viên cũ theo mã, tên, Gmail…" onPick={(sid, eid) => { setPrevSid(sid); set({ previousId: eid }) }} />}
                {err('previousId') && <Text c="red" fz="xs">{k!.errors.previousId}</Text>}
              </Stack>
            )}
            <SimpleGrid cols={{ base: 1, sm: 2 }}>
              <TextInput label="Tên Facebook" required value={f.fb} onChange={(e) => set({ fb: e.currentTarget.value })} />
              <TextInput label="Gmail" required value={f.gmail} onChange={(e) => set({ gmail: e.currentTarget.value })} error={f.gmail ? k?.errors.gmail : undefined} />
              <TextInput label="Họ tên" value={f.fullName} onChange={(e) => set({ fullName: e.currentTarget.value })} />
              <TextInput label="Số điện thoại" value={f.phone} onChange={(e) => set({ phone: e.currentTarget.value })} error={f.phone ? k?.errors.phone : undefined} />
            </SimpleGrid>
            <div>
              <Text fz="sm" fw={500} mb={4}>Gói</Text>
              <SegmentedControl fullWidth value={f.goi} onChange={(v) => set({ goi: v })}
                data={(meta?.packages || []).map((p) => ({ value: p.code, label: `${p.code} · ${p.days + p.bonus} ngày${p.res ? ' · có bảo lưu' : ''}` }))} />
            </div>
            <SimpleGrid cols={{ base: 1, sm: 2 }}>
              <Select label="Khoá" clearable value={f.course} onChange={(v) => set({ course: v })} data={meta?.courses || []} />
              <Select label="Lộ trình" clearable value={f.studyPath || null} onChange={(v) => set({ studyPath: v || '' })} data={meta?.studyPaths || []} />
              <DateInput label="Ngày đăng ký" required valueFormat="DD/MM/YYYY" value={toDate(f.rd)} onChange={(d) => set({ rd: isoOf(d) })} error={k?.errors.rd} />
              <DateInput label="Ngày bắt đầu học" valueFormat="DD/MM/YYYY" clearable placeholder="Để trống nếu chưa hẹn ngày" value={toDate(f.sd)} onChange={(d) => set({ sd: isoOf(d) })} error={k?.errors.sd} />
            </SimpleGrid>
            {k?.warnings.map((w, i) => (
              <Alert key={i} color="yellow" variant="light">
                {warnText(w)}{' '}
                {typeof w !== 'string' && w.enrollmentId && (
                  <Anchor component="button" fz="sm" onClick={() => { set({ regType: 'renewal', previousId: w.enrollmentId! }); setPrevSid(w.studentId ?? null) }}>Chuyển sang gia hạn</Anchor>
                )}
              </Alert>
            ))}
            <Group justify="flex-end">
              <Button size="md" disabled={!k || Object.keys(k.errors).length > 0} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: (r) => setDone(r) })}>
                Tạo hồ sơ {k?.code ? <Text span className="mono" ml={6}>{k.code}</Text> : null}
              </Button>
            </Group>
          </Stack>
        </Card>
      </Grid.Col>

      <Grid.Col span={{ base: 12, md: 5 }}>
        <Stack gap="lg">
          <Card>
            <Title order={4} mb="sm">Xem trước</Title>
            {k?.preview ? (
              <Stack gap="xs">
                <Group justify="space-between"><Text c="dimmed" fz="sm">Mã khoá</Text><Text fw={700} className="mono">{k.code}</Text></Group>
                <Group justify="space-between"><Text c="dimmed" fz="sm">Trạng thái</Text><StatusBadge status={k.preview.status} tone={k.preview.tone} /></Group>
                <Group justify="space-between"><Text c="dimmed" fz="sm">Hết hạn</Text><Text fw={700}>{k.preview.endText}</Text></Group>
                {k.preview.formula && <Group justify="space-between"><Text c="dimmed" fz="sm">Cách tính</Text><Text fz="sm">{k.preview.formula}</Text></Group>}
                <List size="sm" spacing={4} mt={4}>{k.preview.hints.map((x, i) => <List.Item key={i}>{x}</List.Item>)}</List>
                {k.preview.pancakeNote && <Text fz="xs" c="dimmed" mt={4}>Ghi chú Pancake: <span className="mono">{k.preview.pancakeNote}</span></Text>}
              </Stack>
            ) : <Text c="dimmed" fz="sm">Điền thông tin để xem trước.</Text>}
            {k && Object.keys(k.errors).length > 0 && (
              <Alert color="gray" variant="light" mt="sm" title="Còn thiếu">
                <List size="sm">{Object.values(k.errors).map((e, i) => <List.Item key={i}>{e}</List.Item>)}</List>
              </Alert>
            )}
          </Card>
          <MissingCodesCard />
          <Card>
            <Title order={4} mb="sm">Mới đăng ký gần đây <Text span c="dimmed" fz="sm">· hôm nay {recent.data?.todayCount ?? 0}</Text></Title>
            <Table fz="sm" verticalSpacing={5}><Table.Tbody>
              {recent.data?.rows.map((r) => (
                <Table.Tr key={r.id}>
                  <Table.Td><PersonLine e={r} showStatus={false} /></Table.Td>
                  <Table.Td c="dimmed" w={90}>{fmt(r.rd).slice(0, 5)} · {r.regType === 'renewal' ? 'GH' : 'Mới'}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody></Table>
          </Card>
        </Stack>
      </Grid.Col>
    </Grid>
  )
}
