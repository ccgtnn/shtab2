import { afterEach, expect, it, vi } from 'vitest'
import { refreshToday, selected, today, week } from './calendar'
import { dateKey, shift } from '../shared/calendar'
import { label, lengthText, money, points, time } from '../shared/format'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  today.value = selected.value = dateKey(new Date())
})

it('следует за сегодняшним днём в полночь, сохраняет выбор и дату открытой формы', () => {
  let open = false
  vi.stubGlobal('document', { querySelector: () => open })
  vi.useFakeTimers()
  today.value = selected.value = '2024-02-28'
  vi.setSystemTime(new Date(2024, 1, 29, 0, 0))
  expect(refreshToday()).toBe('2024-02-29')
  expect(selected.value).toBe(today.value)
  expect(week.value[0]).toBe('2024-02-23')
  open = true
  vi.setSystemTime(new Date(2024, 2, 1))
  expect(refreshToday()).toBe('2024-03-01')
  expect(selected.value).toBe('2024-02-29')
  open = false
  vi.setSystemTime(new Date(2024, 2, 2))
  refreshToday()
  expect(selected.value).toBe('2024-02-29')
})

it('берёт локальную дату заново и допускает возврат на предыдущий день', () => {
  vi.stubGlobal('document', { querySelector: () => null })
  today.value = selected.value = '2026-01-01'
  vi.useFakeTimers().setSystemTime(new Date(2025, 11, 31, 23, 59))
  refreshToday()
  expect(selected.value).toBe('2025-12-31')
  expect(shift(selected.value, 1)).toBe('2026-01-01')
  selected.value = shift(selected.value, 1)
  expect(week.value.at(-1)).toBe('2026-01-01')
  expect(label(today.value)).toBe('31 декабря')
})

it('сохраняет точность и отличает ноль от пропуска', () => {
  expect([points(null), points(0), points(8.26)]).toEqual(['—', '0', '8,3'])
  expect([lengthText(null), lengthText(0), lengthText(59.9)]).toEqual(['—', '0 ч 0 мин', '1 ч 0 мин'])
  expect(time(-1)).toBe('23:59')
  expect(money(105)).toBe('1,05 ₽')
})
