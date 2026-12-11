import { getWeekday, toCalendarDay } from './date'
import type { Habit, HabitScheduleVersion, LocalDate } from './model'

function validateInterval(every: number): void {
  if (!Number.isSafeInteger(every) || every < 1) {
    throw new RangeError('Интервал должен быть положительным целым числом')
  }
}

function getScheduleVersion(habit: Habit, date: LocalDate): HabitScheduleVersion | undefined {
  for (let index = habit.scheduleVersions.length - 1; index >= 0; index--) {
    const version = habit.scheduleVersions[index]
    if (version && version.effectiveFrom <= date) return version
  }
}

export function isHabitScheduled(habit: Habit, date: LocalDate): boolean {
  const day = toCalendarDay(date)
  if (date < habit.startsOn || (habit.archivedOn !== null && date >= habit.archivedOn)) return false

  const version = getScheduleVersion(habit, date)
  if (!version || version.pauses?.some(pause => pause.from <= date && date < pause.until)) return false

  const { schedule } = version
  switch (schedule.kind) {
    case 'daily':
      return true
    case 'weekly':
      return schedule.weekdays.includes(getWeekday(day))
    case 'interval':
      validateInterval(schedule.every)
      return (day - toCalendarDay(habit.startsOn)) % schedule.every === 0
  }
}

export function setHabitSchedule(habit: Habit, version: HabitScheduleVersion, today: LocalDate): Habit {
  const effectiveDay = toCalendarDay(version.effectiveFrom)
  const currentDay = toCalendarDay(today)
  const last = habit.scheduleVersions.at(-1)
  if (effectiveDay < currentDay || version.effectiveFrom < habit.startsOn ||
      (last && version.effectiveFrom < last.effectiveFrom) ||
      (habit.archivedOn !== null && version.effectiveFrom >= habit.archivedOn)) {
    throw new RangeError('Дата начала версии расписания недопустима')
  }

  if (version.schedule.kind === 'interval') validateInterval(version.schedule.every)
  for (const pause of version.pauses ?? []) {
    if (toCalendarDay(pause.from) < effectiveDay || toCalendarDay(pause.until) <= toCalendarDay(pause.from)) {
      throw new RangeError('Пауза должна иметь непустой диапазон внутри версии расписания')
    }
  }

  const earlierVersions = last?.effectiveFrom === version.effectiveFrom
    ? habit.scheduleVersions.slice(0, -1)
    : habit.scheduleVersions
  return { ...habit, scheduleVersions: [...earlierVersions, version] }
}
