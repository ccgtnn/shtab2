import { label } from '../shared/format'
import { shift } from '../shared/calendar'
import type { Habit, LocalDate } from '../modules/habits'

export const shortDate = (date: LocalDate) => label(date, { day: 'numeric', month: 'short' })

export function dateRange(from: LocalDate, through: LocalDate) {
  const end = shortDate(through)
  if (from === through) return end
  return from.slice(0, 7) === through.slice(0, 7)
    ? `${Number(from.slice(-2))}–${end}`
    : `${shortDate(from)} – ${end}`
}

export const dateWindow = (through: LocalDate, length: number) =>
  Array.from({ length }, (_, i) => shift(through, i + 1 - length))

export function points(value: number | null) {
  if (value === null) return '—'
  const rounded = Math.round(value)
  return rounded > 0 ? `+${rounded}` : rounded < 0 ? `−${Math.abs(rounded)}` : '0'
}

const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

export function scheduleLabel(habit: Habit, date: LocalDate) {
  const version = habit.scheduleVersions.filter(item => item.effectiveFrom <= date).at(-1)
  if (!version) return 'Без расписания'
  if (version.pauses?.some(pause => pause.from <= date && date < pause.until)) return 'Пауза'
  const schedule = version.schedule
  if (schedule.kind === 'weekly') return [...schedule.weekdays].sort().map(day => weekdays[day - 1]).join(', ')
  if (schedule.kind === 'interval' && schedule.every > 1) return `Интервал · ${schedule.every} дн.`
  return 'Каждый день'
}
