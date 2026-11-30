// Ô tìm nhanh: mã khoá, tên Facebook, Gmail hoặc số điện thoại.
import { Combobox, Group, Loader, Text, TextInput, useCombobox } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { IconSearch } from '@tabler/icons-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSearch } from '../api/hooks'
import { CodeTag, StatusBadge } from './bits'

export function SearchBox({ onPick, placeholder = 'Tìm mã khoá, tên, Gmail, SĐT…', w = 340 }: { onPick?: (studentId: number, enrollmentId: number) => void; placeholder?: string; w?: number | string }) {
  const [q, setQ] = useState('')
  const [dq] = useDebouncedValue(q, 200)
  const res = useSearch(dq)
  const nav = useNavigate()
  const combo = useCombobox({ onDropdownClose: () => combo.resetSelectedOption() })
  const rows = res.data || []

  return (
    <Combobox
      store={combo}
      onOptionSubmit={(v) => {
        const r = rows.find((x) => String(x.id) === v)
        combo.closeDropdown()
        setQ('')
        if (!r) return
        if (onPick) onPick(r.studentId, r.id)
        else nav(`/hoc-vien/${r.studentId}`)
      }}
    >
      <Combobox.Target>
        <TextInput
          w={w}
          value={q}
          placeholder={placeholder}
          leftSection={<IconSearch size={16} />}
          rightSection={res.isFetching ? <Loader size={14} /> : null}
          onChange={(e) => { setQ(e.currentTarget.value); combo.openDropdown(); combo.updateSelectedOptionIndex() }}
          onFocus={() => combo.openDropdown()}
          onBlur={() => combo.closeDropdown()}
        />
      </Combobox.Target>
      <Combobox.Dropdown hidden={dq.trim().length < 2}>
        <Combobox.Options>
          {rows.length === 0 && !res.isFetching ? <Combobox.Empty>Không thấy ai khớp “{dq}”</Combobox.Empty> : null}
          {rows.map((r) => (
            <Combobox.Option value={String(r.id)} key={r.id}>
              <Group justify="space-between" wrap="nowrap" gap="xs">
                <div style={{ minWidth: 0 }}>
                  <Group gap={6} wrap="nowrap"><Text fz="sm" fw={600} truncate>{r.fb}</Text><CodeTag code={r.code} /></Group>
                  <Text fz="xs" c="dimmed" truncate>{r.gmail}</Text>
                </div>
                <StatusBadge status={r.status} tone={r.tone} size="xs" />
              </Group>
            </Combobox.Option>
          ))}
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  )
}
