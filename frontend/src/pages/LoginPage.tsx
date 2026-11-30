import { Alert, Button, Card, Center, PinInput, Stack, Text, Title } from '@mantine/core'
import { IconLock } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { ApiError } from '../api/client'
import { useSession } from '../session'

export function LoginPage() {
  const { login } = useSession()
  const [code, setCode] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (c = code) => {
    if (c.length !== 6) return
    setBusy(true)
    setErr(null)
    try {
      await login(c)
    } catch (e) {
      setErr(e instanceof ApiError ? e.message : 'Không kết nối được máy chủ.')
      setCode('')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => { if (code.length === 6) submit(code) }, [code]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Center mih="100vh" bg="light-dark(#eceee9, #151815)" p="md">
      <Card w={380} shadow="sm" p="xl">
        <Stack align="center" gap="md">
          <div style={{ width: 48, height: 48, borderRadius: 14, background: 'var(--mantine-color-reu-6)', display: 'grid', placeItems: 'center', color: '#fff' }}>
            <IconLock size={24} />
          </div>
          <Stack gap={2} align="center">
            <Title order={3}>Hồ sơ học viên</Title>
            <Text c="dimmed" fz="sm">Nhập mã 6 số của bạn</Text>
          </Stack>
          <PinInput length={6} type="number" mask oneTimeCode autoFocus size="lg" value={code} onChange={setCode} disabled={busy} error={!!err} />
          {err && <Alert color="red" w="100%" variant="light">{err}</Alert>}
          <Button fullWidth size="md" loading={busy} disabled={code.length !== 6} onClick={() => submit()}>Vào</Button>
          <Text fz="xs" c="dimmed" ta="center">Quên mã thì nhắn quản lý cấp lại. Nhập sai 5 lần liền sẽ bị khoá 15 phút.</Text>
        </Stack>
      </Card>
    </Center>
  )
}
