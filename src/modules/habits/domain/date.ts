import type { DateRelation, Weekday } from './model'

import { dayMs } from '../../../shared/calendar'
export { toCalendarDay, fromCalendarDay } from '../../../shared/calendar'

export function getWeekday(day: number): Weekday {
  return (new Date(day * dayMs).getUTCDay() || 7) as Weekday
}

export function getDateRelation(day: number, today: number): DateRelation {
  if (day < today) return 'past'
  if (day > today) return 'future'
  return 'today'
}
