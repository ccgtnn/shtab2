import { toCalendarDay } from './date'
import { isHabitActiveOn } from './habit'
import type { Habit, HabitMark, HabitMarkType, HabitMarkValue, LocalDate } from './model'
import { isHabitScheduled } from './schedule'

export function isValidHabitMarkValue(type: HabitMarkType, value: unknown): value is HabitMarkValue {
  if (type === 'check') return typeof value === 'boolean'
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 10
}

export function isPositiveMark(habit: Habit, mark: HabitMark | null): boolean {
  return mark !== null && mark.value !== false && isValidHabitMarkValue(habit.markType, mark.value)
}

function assertEditableDate(date: LocalDate, today: LocalDate): void {
  if (toCalendarDay(date) > toCalendarDay(today)) {
    throw new RangeError('Будущую дату нельзя отметить')
  }
}

function withoutMark(habit: Habit, marks: readonly HabitMark[], date: LocalDate): HabitMark[] {
  return marks.filter(mark => mark.habitId !== habit.id || mark.date !== date)
}

export function clearHabitMark(
  habit: Habit, marks: readonly HabitMark[], date: LocalDate, today: LocalDate,
): readonly HabitMark[] {
  assertEditableDate(date, today)
  return withoutMark(habit, marks, date)
}

export function setHabitMark(
  habit: Habit, marks: readonly HabitMark[], date: LocalDate, value: boolean | number, today: LocalDate,
): readonly HabitMark[] {
  assertEditableDate(date, today)
  if (habit.direction === 'harmful') {
    if (!isHabitActiveOn(habit, date)) throw new RangeError('Дата вне срока действия привычки')
  } else if (!isHabitScheduled(habit, date)) {
    throw new RangeError('Привычка не запланирована на эту дату')
  }
  if (!isValidHabitMarkValue(habit.markType, value)) throw new RangeError('Недопустимое значение отметки')
  const remaining = withoutMark(habit, marks, date)
  return [...remaining, { habitId: habit.id, date, value }]
}
