import { Alert, Button, Card, PinInput, Stack, Text, Title } from '@mantine/core'
import { IconLock } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import { ApiError } from '../api/client'
import { useSession } from '../session'
import classes from './LoginPage.module.css'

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
    <div className={classes.page}>
      <Card className={classes.card} shadow="xl" p={36} radius="xl">
        <Stack align="center" gap="lg">
          <div className={classes.mark}>
            <IconLock size={26} />
          </div>
          <Stack gap={4} align="center">
            <Title order={2} fz={26}>Hồ sơ học viên</Title>
            <Text c="dimmed" fz="sm">Nhập mã 6 số của bạn để vào</Text>
          </Stack>
          <PinInput length={6} type="number" mask oneTimeCode autoFocus size="lg" gap={10} value={code} onChange={setCode} disabled={busy} error={!!err} classNames={{ input: classes.pin }} />
          {err && <Alert color="red" w="100%" variant="light" radius="md">{err}</Alert>}
          <Button className={classes.submit} fullWidth size="md" radius="md" loading={busy} disabled={code.length !== 6} onClick={() => submit()}>Vào</Button>
          <Text fz="xs" c="dimmed" ta="center" maw={290}>Quên mã thì nhắn quản lý cấp lại. Nhập sai 5 lần liền sẽ bị khoá 15 phút.</Text>
        </Stack>
      </Card>
    </div>
  )
}
