import { toCalendarDay } from './date'
import type { Habit, LocalDate } from './model'

export function isHabitActiveOn(habit: Habit, date: LocalDate): boolean {
  return date >= habit.startsOn && (habit.archivedOn === null || date < habit.archivedOn)
}

export function replaceHabit(
  previous: Habit, replacement: Habit, today: LocalDate,
): { readonly archived: Habit; readonly replacement: Habit } {
  const replacementDay = toCalendarDay(replacement.startsOn)
  if (replacementDay < toCalendarDay(today) || !isHabitActiveOn(previous, replacement.startsOn)) {
    throw new RangeError('Дата замены привычки недопустима')
  }
  if (replacement.id === previous.id || replacement.archivedOn !== null) {
    throw new RangeError('Для замены нужна активная привычка с новым UUID')
  }
  return {
    archived: { ...previous, archivedOn: replacement.startsOn },
    replacement: { ...replacement, archivedOn: previous.archivedOn },
  }
}
