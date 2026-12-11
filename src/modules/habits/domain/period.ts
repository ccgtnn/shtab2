import { fromCalendarDay, toCalendarDay } from './date'
import { getHabitDisciplineInput, getHabitsForDate } from './day'
import type { Habit, HabitMark, HabitsDay, LocalDate } from './model'

export function getHabitsForPeriod(
  habits: readonly Habit[], marks: readonly HabitMark[], from: LocalDate, through: LocalDate, today: LocalDate,
): readonly HabitsDay[] {
  const start = toCalendarDay(from)
  const end = toCalendarDay(through)
  if (start > end) throw new RangeError('Начало периода позже окончания')

  const marksByDate = new Map<LocalDate, HabitMark[]>()
  for (const mark of marks) {
    if (mark.date < from || mark.date > through) continue
    const dayMarks = marksByDate.get(mark.date)
    if (dayMarks) dayMarks.push(mark)
    else marksByDate.set(mark.date, [mark])
  }

  const result: HabitsDay[] = []
  for (let day = start; day <= end; day++) {
    const date = fromCalendarDay(day)
    const dayHabits = getHabitsForDate(habits, marksByDate.get(date) ?? [], date, today)
    result.push({ date, habits: dayHabits, discipline: getHabitDisciplineInput(dayHabits) })
  }
  return result
}
