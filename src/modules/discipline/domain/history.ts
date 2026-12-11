import {
  getHabitsForPeriod, toCalendarDay, type Habit, type HabitData, type HabitDay, type LocalDate,
} from '../../habits'
import { disciplineDay, type Day } from './day'

const initialIndex = 50

export interface DisciplineOptions {
  readonly today: LocalDate
  readonly trackingFrom?: LocalDate | null
}

export interface DisciplineHeatmapDay {
  readonly date: LocalDate
  readonly index: number
  readonly change: number
  readonly planned: number
  readonly done: number
  readonly harmful: number
}

export interface DisciplineDayDetails extends DisciplineHeatmapDay {
  readonly previous: number
  readonly closed: boolean
  readonly missed: number
  readonly helpfulChange: number
  readonly harmfulChange: number
  readonly habits: readonly HabitDay[]
}

export interface DisciplineHistory {
  readonly currentIndex: number | null
  readonly dayChange: number | null
  readonly change7: number | null
  readonly change30: number | null
  day(date: LocalDate): DisciplineDayDetails | null
  history(from: LocalDate, through: LocalDate): readonly DisciplineDayDetails[]
  heatmap(from: LocalDate, through: LocalDate): readonly DisciplineHeatmapDay[]
}

function firstCandidateDay(habits: readonly Habit[], boundary: LocalDate | null): LocalDate | null {
  let first: LocalDate | null = null
  for (const habit of habits) {
    const start = boundary && boundary > habit.startsOn ? boundary : habit.startsOn
    if (habit.archivedOn && habit.archivedOn <= start) continue
    if (first === null || start < first) first = start
  }
  return first
}

export function calculateDiscipline(
  { habits, marks }: HabitData, { today, trackingFrom = null }: DisciplineOptions,
): DisciplineHistory {
  toCalendarDay(today)
  if (trackingFrom !== null) toCalendarDay(trackingFrom)
  const from = firstCandidateDay(habits, trackingFrom)
  const days: DisciplineDayDetails[] = []
  let previous = initialIndex
  if (from !== null && from <= today) {
    for (const day of getHabitsForPeriod(habits, marks, from, today, today)) {
      const { planned, done, harmful } = day.discipline
      if (days.length === 0 && planned === 0 && harmful === 0) continue
      const closed = day.date < today
      const input: Day = { previous, planned, done, harmful, closed }
      const index = disciplineDay(input)
      const withoutHarmful = harmful ? disciplineDay({ ...input, harmful: 0 }) : index
      days.push({
        date: day.date, index, previous, closed, planned, done, harmful, habits: day.habits,
        missed: closed ? planned - done : 0,
        change: index - previous,
        helpfulChange: withoutHarmful - previous,
        harmfulChange: index - withoutHarmful,
      })
      previous = index
    }
  }

  const byDate = new Map(days.map(day => [day.date, day]))
  const current = days.at(-1)
  const windowChange = (length: number) => current ? current.index - (days.at(-length)?.previous ?? initialIndex) : null

  function history(from: LocalDate, through: LocalDate): readonly DisciplineDayDetails[] {
    if (toCalendarDay(from) > toCalendarDay(through)) throw new RangeError('Начало периода позже окончания')
    return days.filter(day => day.date >= from && day.date <= through)
  }

  return {
    currentIndex: current?.index ?? null,
    dayChange: current?.change ?? null,
    change7: windowChange(7),
    change30: windowChange(30),
    day(date) {
      toCalendarDay(date)
      return byDate.get(date) ?? null
    },
    history,
    heatmap(from, through) {
      return history(from, through).map(({ date, index, change, planned, done, harmful }) =>
        ({ date, index, change, planned, done, harmful }))
    },
  }
}
