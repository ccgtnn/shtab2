import type { DateRelation, LocalDate, Weekday } from './model'

const dayMs = 86_400_000

export function toCalendarDay(date: LocalDate): number {
  if (/^\d{4}-\d{2}-\d{2}$/.test(date) && !date.startsWith('0000')) {
    const parsed = new Date(`${date}T00:00:00.000Z`)
    if (Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date) {
      return parsed.getTime() / dayMs
    }
  }
  throw new RangeError('Ожидается календарная дата YYYY-MM-DD')
}

export function fromCalendarDay(day: number): LocalDate {
  return new Date(day * dayMs).toISOString().slice(0, 10)
}

export function getWeekday(day: number): Weekday {
  return (new Date(day * dayMs).getUTCDay() || 7) as Weekday
}

export function getDateRelation(day: number, today: number): DateRelation {
  if (day < today) return 'past'
  if (day > today) return 'future'
  return 'today'
}
