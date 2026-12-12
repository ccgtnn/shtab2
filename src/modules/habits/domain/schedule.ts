import { fromCalendarDay, getWeekday, toCalendarDay } from './date'
import { isHabitActiveOn } from './habit'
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
  if (!isHabitActiveOn(habit, date)) return false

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

function firstScheduledDay(schedule: HabitScheduleVersion['schedule'], from: number, start: number) {
  switch (schedule.kind) {
    case 'daily': return from
    case 'weekly': return from + Math.min(...schedule.weekdays.map(day => (day - getWeekday(from) + 7) % 7))
    case 'interval': {
      validateInterval(schedule.every)
      const elapsed = (from - start) % schedule.every
      return elapsed === 0 ? from : from + schedule.every - elapsed
    }
  }
}

export function getNextHabitDate(habit: Habit, after: LocalDate): LocalDate | null {
  const start = toCalendarDay(habit.startsOn)
  const from = Math.max(start, toCalendarDay(after) + 1)
  const end = habit.archivedOn ? toCalendarDay(habit.archivedOn) : toCalendarDay('9999-12-31') + 1
  for (const [index, version] of habit.scheduleVersions.entries()) {
    const next = habit.scheduleVersions[index + 1]
    const until = next ? Math.min(end, toCalendarDay(next.effectiveFrom)) : end
    let cursor = Math.max(from, toCalendarDay(version.effectiveFrom))
    while (cursor < until) {
      const candidate = firstScheduledDay(version.schedule, cursor, start)
      if (candidate >= until) break
      const date = fromCalendarDay(candidate)
      const pause = version.pauses?.find(item => item.from <= date && date < item.until)
      if (!pause) return date
      cursor = toCalendarDay(pause.until)
    }
  }
  return null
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
