// Các hộp thao tác trên một hồ sơ. Mỗi hộp: nhập → máy kiểm tra ngay (xem trước) → bấm lưu.
import { Alert, Button, Checkbox, Group, List, Modal, NumberInput, Select, SimpleGrid, Stack, Text, TextInput, Textarea } from '@mantine/core'
import { DateInput } from '@mantine/dates'
import { useDebouncedValue } from '@mantine/hooks'
import { useEffect, useState } from 'react'
import { usePreview, useWrite } from '../api/hooks'
import { warnText, type EnrollmentDetail, type ReservationView, type Warning } from '../api/types'
import { fmt, isoOf } from '../lib/format'
import { useSession } from '../session'

const toDate = (iso: string | null | undefined) => (iso ? new Date(iso + 'T00:00:00') : null)

export function Preview({ error, warnings, children }: { error?: string | null; warnings?: Warning[]; children?: React.ReactNode }) {
  return (
    <Stack gap={6}>
      {error && <Alert color="red" variant="light">{error}</Alert>}
      {warnings?.map((w, i) => <Alert key={i} color="yellow" variant="light">{warnText(w)}</Alert>)}
      {!error && children}
    </Stack>
  )
}

// ------------------------------------------------------------------ sửa hồ sơ
interface EditOut { error: string | null; changes: string[]; warnings: Warning[]; endOldText?: string; endNewText?: string; noChange?: boolean }

export function EditModal({ h, opened, onClose }: { h: EnrollmentDetail; opened: boolean; onClose: () => void }) {
  const { meta } = useSession()
  const init = () => ({ fb: h.fb, phone: h.phone, fullName: h.fullName, studyPath: h.studyPath, course: h.course, rd: h.rd, sd: h.sd, note: '' })
  const [f, setF] = useState(init)
  useEffect(() => { if (opened) setF(init()) }, [opened]) // eslint-disable-line react-hooks/exhaustive-deps
  const [df] = useDebouncedValue(f, 250)
  const pv = usePreview<EditOut>(['edit', h.id], `/enrollments/${h.id}/check-edit`, df, opened)
  const save = useWrite<void>(() => ({ path: `/enrollments/${h.id}`, method: 'PATCH', body: f }), { ok: 'Đã lưu hồ sơ.' })
  const k = pv.data
  const set = (p: Partial<typeof f>) => setF({ ...f, ...p })

  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>Sửa hồ sơ {h.code}</Text>} size="lg">
      <Stack gap="sm">
        <SimpleGrid cols={2}>
          <TextInput label="Tên Facebook" value={f.fb} onChange={(e) => set({ fb: e.currentTarget.value })} />
          <TextInput label="Họ tên" value={f.fullName} onChange={(e) => set({ fullName: e.currentTarget.value })} />
          <TextInput label="Số điện thoại" value={f.phone} onChange={(e) => set({ phone: e.currentTarget.value })} />
          <Select label="Khoá" clearable value={f.course} onChange={(v) => set({ course: v })} data={meta?.courses || []} />
          <Select label="Lộ trình" clearable value={f.studyPath || null} onChange={(v) => set({ studyPath: v || '' })} data={meta?.studyPaths || []} />
          <div />
          <DateInput label="Ngày đăng ký" valueFormat="DD/MM/YYYY" value={toDate(f.rd)} onChange={(d) => set({ rd: isoOf(d) })} />
          <DateInput label="Ngày bắt đầu học" valueFormat="DD/MM/YYYY" clearable placeholder="Chưa kích hoạt" value={toDate(f.sd)} onChange={(d) => set({ sd: isoOf(d) })} />
        </SimpleGrid>
        <Text fz="xs" c="dimmed">Gmail đổi ở nút “Đổi Gmail” riêng (cần lý do, có lịch sử).</Text>
        <TextInput label="Ghi chú lý do sửa (không bắt buộc)" value={f.note} onChange={(e) => set({ note: e.currentTarget.value })} />
        <Preview error={k?.error} warnings={k?.warnings}>
          {k && !k.noChange && k.changes.length > 0 && (
            <Alert color="teal" variant="light" title="Sẽ đổi">
              <List size="sm">{k.changes.map((c, i) => <List.Item key={i}>{c}</List.Item>)}</List>
              {k.endOldText !== k.endNewText && <Text fz="sm" mt={4}>Ngày hết hạn: {k.endOldText} → <b>{k.endNewText}</b></Text>}
            </Alert>
          )}
        </Preview>
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>Thôi</Button>
          <Button disabled={!k || !!k.error || k.noChange || !k.changes.length} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Lưu</Button>
        </Group>
      </Stack>
    </Modal>
  )
}

// ------------------------------------------------------------------ đổi Gmail
interface GmailOut { error: string | null; warnings: Warning[]; targets: string[]; grant: boolean; mergeInto: number | null; currentStatus?: string }

export function GmailModal({ h, opened, onClose }: { h: EnrollmentDetail; opened: boolean; onClose: () => void }) {
  const [f, setF] = useState({ new: '', reason: '' })
  useEffect(() => { if (opened) setF({ new: '', reason: '' }) }, [opened])
  const [df] = useDebouncedValue(f, 250)
  const pv = usePreview<GmailOut>(['gmail', h.id], `/enrollments/${h.id}/check-gmail`, df, opened && !!df.new)
  const save = useWrite<void>(() => ({ path: `/enrollments/${h.id}/gmail`, body: f }), { ok: 'Đã đổi Gmail.' })
  const k = f.new ? pv.data : undefined
  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>Đổi Gmail · {h.code}</Text>}>
      <Stack gap="sm">
        <Text fz="sm">Gmail hiện tại: <b className="mono">{h.gmail || '—'}</b></Text>
        <TextInput label="Gmail mới" value={f.new} onChange={(e) => setF({ ...f, new: e.currentTarget.value })} />
        <TextInput label="Lý do" placeholder="VD: học viên đổi Gmail, gõ nhầm…" value={f.reason} onChange={(e) => setF({ ...f, reason: e.currentTarget.value })} />
        {k && (
          <Preview error={k.error} warnings={k.warnings}>
            <Alert color="teal" variant="light">
              Đổi cho {k.targets.length} hồ sơ: {k.targets.join(', ')}.<br />
              {k.grant ? 'Cần cấp quyền video cho Gmail mới, gỡ Gmail cũ.' : 'Gỡ quyền Gmail cũ (khoá không còn chạy).'}
              {k.mergeInto ? <><br />Gmail mới đã thuộc học viên khác: hai hồ sơ sẽ gộp làm một người.</> : null}
            </Alert>
          </Preview>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>Thôi</Button>
          <Button disabled={!k || k.error !== null || !f.reason.trim()} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>Đổi Gmail</Button>
        </Group>
      </Stack>
    </Modal>
  )
}

// ------------------------------------------------------------------ bảo lưu (thêm / sửa)
interface ResOut { error: string | null; days: number | null; over?: boolean; late?: boolean; used?: number; after?: number; total?: number; endOldText?: string; endNewText?: string; oldDays?: number }

export function ReservationModal({ h, res, opened, onClose }: { h: EnrollmentDetail; res?: ReservationView | null; opened: boolean; onClose: () => void }) {
  const { meta } = useSession()
  const editing = !!res
  const [f, setF] = useState({ s: res?.s ?? null as string | null, e: res?.e ?? null as string | null, reason: '' })
  useEffect(() => { if (opened) setF({ s: res?.s ?? null, e: res?.e ?? null, reason: '' }) }, [opened, res])
  const path = editing ? `/reservations/${res!.id}/check-edit` : `/enrollments/${h.id}/check-reservation`
  const pv = usePreview<ResOut>(['res', h.id, res?.id], path, f, opened && !!f.s && !!f.e)
  const save = useWrite<void, { pending?: boolean; endNew?: string }>(
    () => (editing ? { path: `/reservations/${res!.id}`, method: 'PATCH', body: f } : { path: `/enrollments/${h.id}/reservations`, body: f }),
    { ok: (r) => (r.pending ? 'Đã gửi quản lý duyệt (vượt quyền).' : `Đã lưu bảo lưu. Hết hạn mới: ${r.endNew}`) },
  )
  const k = f.s && f.e ? pv.data : undefined
  const max = meta?.resMax ?? 90
  const needReason = editing || k?.over
  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>{editing ? `Sửa bảo lưu đợt ${res!.index}` : 'Thêm đợt bảo lưu'} · {h.code}</Text>}>
      <Stack gap="sm">
        <Text fz="sm" c="dimmed">Đã dùng {h.resUsed}/{max} ngày bảo lưu. Ngày kết thúc là ngày học viên học lại.</Text>
        <SimpleGrid cols={2}>
          <DateInput label="Từ ngày" valueFormat="DD/MM/YYYY" value={toDate(f.s)} onChange={(d) => setF({ ...f, s: isoOf(d) })} />
          <DateInput label="Học lại ngày" valueFormat="DD/MM/YYYY" value={toDate(f.e)} minDate={toDate(f.s) || undefined} onChange={(d) => setF({ ...f, e: isoOf(d) })} />
        </SimpleGrid>
        {k && (
          <Preview error={k.error}>
            <Alert color={k.over ? 'orange' : 'teal'} variant="light">
              {k.days} ngày{editing && k.oldDays != null ? ` (trước: ${k.oldDays})` : ''} · tổng sau khi lưu {editing ? k.total : k.after}/{max} ngày.<br />
              Hết hạn: {k.endOldText} → <b>{k.endNewText}</b>
              {k.over && <><br /><b>Vượt {max} ngày:</b> cần lý do, quản lý duyệt rồi mới tính.</>}
              {k.late && <><br />Ngày bắt đầu đã qua: ghi lùi.</>}
            </Alert>
          </Preview>
        )}
        {needReason && <TextInput label={editing ? 'Lý do sửa' : 'Lý do (để quản lý duyệt)'} value={f.reason} onChange={(e) => setF({ ...f, reason: e.currentTarget.value })} />}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>Thôi</Button>
          <Button disabled={!k || !!k.error || (needReason && !f.reason.trim())} loading={save.isPending} onClick={() => save.mutate(undefined, { onSuccess: onClose })}>
            {k?.over ? 'Gửi duyệt' : 'Lưu'}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}

// ------------------------------------------------------------------ cộng ngày / đề nghị cộng ngày
interface ExtraOut { error: string | null; days: number | null; endOldText?: string; endNewText?: string; pendingCount: number }

export function ExtraModal({ h, opened, onClose, request }: { h: EnrollmentDetail; opened: boolean; onClose: () => void; request?: { id: number; kind: string; days: number; reason: string } | null }) {
  const { meta, isQl } = useSession()
  const kinds = Object.keys(meta?.extraKinds || {})
  const blank = { kind: request?.kind || kinds[0] || 'Đền bù', days: request?.days ?? (null as number | null), reason: request?.reason || '', confirmNoDuplicate: false }
  const [f, setF] = useState(blank)
  useEffect(() => { if (opened) setF(blank) }, [opened]) // eslint-disable-line react-hooks/exhaustive-deps
  const [df] = useDebouncedValue(f, 250)
  const pv = usePreview<ExtraOut>(['extra', h.id], `/enrollments/${h.id}/check-extra`, { ...df, days: df.days ?? 0 }, opened && !!df.days)
  const save = useWrite<void, { request?: boolean; endNew?: string }>(
    () => (request ? { path: `/requests/${request.id}`, method: 'PATCH', body: { kind: f.kind, days: f.days, reason: f.reason } } : { path: `/enrollments/${h.id}/extra-days`, body: f }),
    { ok: (r) => (request ? 'Đã sửa đề nghị.' : r.request ? 'Đã gửi đề nghị, chờ quản lý duyệt.' : `Đã cộng ngày. Hết hạn mới: ${r.endNew}`) },
  )
  const k = f.days ? pv.data : undefined
  const direct = isQl && !request
  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>{request ? 'Sửa đề nghị cộng ngày' : direct ? 'Cộng ngày' : 'Đề nghị cộng ngày'} · {h.code}</Text>}>
      <Stack gap="sm">
        {!direct && !request && <Text fz="sm" c="dimmed">Đề nghị sẽ chờ quản lý duyệt rồi mới cộng vào hạn học.</Text>}
        <SimpleGrid cols={2}>
          <Select label="Loại" value={f.kind} onChange={(v) => setF({ ...f, kind: v || f.kind })} data={kinds} allowDeselect={false} />
          <NumberInput label="Số ngày" min={1} max={365} value={f.days ?? ''} onChange={(v) => setF({ ...f, days: typeof v === 'number' ? v : null })} />
        </SimpleGrid>
        <TextInput label="Lý do" placeholder={meta?.extraKinds[f.kind]} value={f.reason} onChange={(e) => setF({ ...f, reason: e.currentTarget.value })} />
        {k && (
          <Preview error={k.error}>
            <Alert color="teal" variant="light">Hết hạn: {k.endOldText} → <b>{k.endNewText}</b></Alert>
          </Preview>
        )}
        {!request && !!k?.pendingCount && (
          <Checkbox label={`Mã này đang có ${k.pendingCount} đề nghị chờ duyệt — tôi chắc đề nghị này không trùng`} checked={f.confirmNoDuplicate} onChange={(e) => setF({ ...f, confirmNoDuplicate: e.currentTarget.checked })} />
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>Thôi</Button>
          <Button disabled={!k || !!k.error || !f.reason.trim() || (!request && !!k.pendingCount && !f.confirmNoDuplicate)} loading={save.isPending}
            onClick={() => save.mutate(undefined, { onSuccess: onClose })}>
            {request ? 'Lưu' : direct ? 'Cộng ngày' : 'Gửi đề nghị'}
          </Button>
        </Group>
      </Stack>
    </Modal>
  )
}

// ------------------------------------------------------------------ hỏi lý do (xoá bảo lưu, đề nghị xoá hồ sơ, từ chối…)
export function ReasonModal({ opened, onClose, title, label = 'Lý do', confirm, color = 'red', onConfirm, loading, children }: {
  opened: boolean; onClose: () => void; title: string; label?: string; confirm: string; color?: string; loading?: boolean
  onConfirm: (reason: string) => void; children?: React.ReactNode
}) {
  const [r, setR] = useState('')
  useEffect(() => { if (opened) setR('') }, [opened])
  return (
    <Modal opened={opened} onClose={onClose} title={<Text fw={700}>{title}</Text>}>
      <Stack gap="sm">
        {children}
        <Textarea label={label} autosize minRows={2} value={r} onChange={(e) => setR(e.currentTarget.value)} data-autofocus />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>Thôi</Button>
          <Button color={color} disabled={!r.trim()} loading={loading} onClick={() => onConfirm(r.trim())}>{confirm}</Button>
        </Group>
      </Stack>
    </Modal>
  )
}

export const endText = (h: EnrollmentDetail) => fmt(h.end)
