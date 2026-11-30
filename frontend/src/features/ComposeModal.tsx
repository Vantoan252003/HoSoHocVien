// Soạn tin nhắn mẫu cho một việc nhắc: chọn kiểu phím tắt + xưng hô, chép tin, mở Pancake.
import { Alert, Badge, Button, Group, Modal, SegmentedControl, Stack, Text, Textarea } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconCopy, IconExternalLink, IconPhoto } from '@tabler/icons-react'
import { useEffect, useMemo, useState } from 'react'
import { useWrite } from '../api/hooks'
import type { Task } from '../api/types'
import { copyText, fmtS, pancakeUrl } from '../lib/format'
import { compose, XUNG } from '../lib/messages'
import { useSession } from '../session'

export function ComposeModal({ task, onClose }: { task: Task | null; onClose: () => void }) {
  const { meta } = useSession()
  const [kieu, setKieu] = useState<string | undefined>()
  const [xung, setXung] = useState<string | null>(null)
  const [text, setText] = useState('')
  const setSal = useWrite<{ sid: number; value: string }>((v) => ({ path: `/students/${v.sid}/salutation`, body: { value: v.value } }), { silent: true })

  useEffect(() => { setKieu(undefined); setXung(task?.msg.salutation ?? null) }, [task?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const t = useMemo(() => (task ? { ...task, msg: { ...task.msg, salutation: xung } } : null), [task, xung])
  const c = useMemo(() => (t && meta ? compose(t, meta.templates, kieu) : null), [t, meta, kieu])
  useEffect(() => { if (c) setText(c.text) }, [c])

  if (!task || !c) return <Modal opened={false} onClose={onClose}>{null}</Modal>
  const conv = task.enrollment.pancake?.conv

  return (
    <Modal opened={!!task} onClose={onClose} size="lg" title={<Text fw={700}>Soạn tin · {task.enrollment.fb} <Text span c="dimmed" fz="sm">({task.enrollment.code})</Text></Text>}>
      <Stack gap="sm">
        <Text fz="sm" c="dimmed">{task.text}{task.overdue ? ` · tồn từ ${fmtS(task.day)}` : ''}</Text>
        {c.kieu && (
          <div>
            <Text fz="xs" fw={600} mb={4}>Kiểu tin</Text>
            <SegmentedControl fullWidth size="xs" value={c.chosen} onChange={setKieu} data={c.kieu.map((k) => ({ value: k.k, label: `${k.k} · ${k.ten}` }))} />
          </div>
        )}
        <div>
          <Text fz="xs" fw={600} mb={4}>Xưng hô {!xung && <Text span c="orange" fz="xs">(chưa chọn — đang dùng “bạn”)</Text>}</Text>
          <SegmentedControl size="xs" value={xung || ''} data={XUNG.map((x) => ({ value: x, label: x }))}
            onChange={(v) => { setXung(v); setSal.mutate({ sid: task.enrollment.studentId, value: v }) }} />
        </div>
        <Textarea autosize minRows={6} maxRows={16} value={text} onChange={(e) => setText(e.currentTarget.value)} />
        <Group gap="xs">
          {c.shortcut && <Badge variant="outline" color="gray">Phím tắt Pancake: /{c.shortcut}</Badge>}
          {c.hasImage && <Badge leftSection={<IconPhoto size={12} />} color="yellow">Phím tắt này có kèm ảnh: gửi bằng /{c.shortcut} trên Pancake</Badge>}
        </Group>
        {!conv && <Alert color="gray" variant="light">Chưa nối được hội thoại Pancake cho học viên này: tìm tên trên Pancake để gửi.</Alert>}
        <Group justify="flex-end" gap="xs">
          <Button variant="default" leftSection={<IconCopy size={16} />}
            onClick={async () => {
              const ok = await copyText(text)
              notifications.show({ color: ok ? 'teal' : 'red', message: ok ? 'Đã chép tin.' : 'Không chép được, bôi đen để chép tay.' })
            }}>
            Chép tin
          </Button>
          {conv && (
            <Button component="a" href={pancakeUrl(conv)} target="_blank" rel="noreferrer" leftSection={<IconExternalLink size={16} />}
              onClick={() => { copyText(text) }}>
              Chép & mở Pancake
            </Button>
          )}
        </Group>
        <Text fz="xs" c="dimmed">Máy không tự gửi tin: người gửi trên Pancake. Gửi xong, máy đọc Pancake sẽ tự nhận ra và đánh dấu hoàn thành.</Text>
      </Stack>
    </Modal>
  )
}
