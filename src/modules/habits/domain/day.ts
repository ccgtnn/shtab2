import { getDateRelation, toCalendarDay } from './date'
import { isPositiveMark } from './marks'
import type {
  DateRelation, Habit, HabitDay, HabitDayStatus, HabitDisciplineInput, HabitId, HabitMark, LocalDate,
} from './model'
import { isHabitScheduled } from './schedule'

function getStatus(
  habit: Habit, scheduled: boolean, relation: DateRelation, mark: HabitMark | null,
): HabitDayStatus {
  if (!scheduled) return 'unplanned'
  if (relation === 'future') return 'pending'
  const helpful = habit.direction === 'helpful'
  if (isPositiveMark(habit, mark)) return helpful ? 'done' : 'harmful'
  return helpful && relation === 'past' ? 'missed' : 'pending'
}

function resolveHabitDay(
  habit: Habit, mark: HabitMark | null, date: LocalDate, relation: DateRelation,
): HabitDay {
  const scheduled = isHabitScheduled(habit, date)
  const status = getStatus(habit, scheduled, relation, mark)
  return { habit, date, relation, scheduled, mark, status }
}

export function getHabitDay(
  habit: Habit, marks: readonly HabitMark[], date: LocalDate, today: LocalDate,
): HabitDay {
  const relation = getDateRelation(toCalendarDay(date), toCalendarDay(today))
  for (let index = marks.length - 1; index >= 0; index--) {
    const mark = marks[index]
    if (mark?.habitId === habit.id && mark.date === date) return resolveHabitDay(habit, mark, date, relation)
  }
  return resolveHabitDay(habit, null, date, relation)
}

export function getHabitsForDate(
  habits: readonly Habit[], marks: readonly HabitMark[], date: LocalDate, today: LocalDate,
): readonly HabitDay[] {
  const relation = getDateRelation(toCalendarDay(date), toCalendarDay(today))
  const marksByHabit = new Map<HabitId, HabitMark>()
  for (const mark of marks) {
    if (mark.date === date) marksByHabit.set(mark.habitId, mark)
  }
  return habits
    .map(habit => resolveHabitDay(habit, marksByHabit.get(habit.id) ?? null, date, relation))
    .filter(day => day.scheduled || day.mark !== null)
}

export function getHabitDisciplineInput(days: readonly HabitDay[]): HabitDisciplineInput {
  let planned = 0
  let done = 0
  let harmful = 0
  for (const day of days) {
    if (day.scheduled && day.habit.direction === 'helpful') planned++
    if (day.status === 'done') done++
    if (day.status === 'harmful') harmful++
  }
  return { planned, done, harmful }
}
