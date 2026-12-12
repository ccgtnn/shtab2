import { calendarDate, day, occurrence, type LocalDate, type TaskData, type TaskOccurrence } from './model'

type Dated = TaskOccurrence & { readonly date: LocalDate }

function range(data: TaskData, from: number, through: number): Dated[] {
  const rows: Dated[] = []
  const active = new Set(data.tasks.filter(task => !task.archived).map(task => task.id))
  const overrides = new Set<string>()
  for (const row of data.occurrences) {
    if (row.origin !== null) overrides.add(row.taskId + row.origin)
    if (row.date === null || (!row.completed && !active.has(row.taskId))) continue
    const value = day(row.date)
    if (value >= from && value <= through) rows.push({ ...row, date: row.date })
  }
  for (const { id, repeat, archived } of data.tasks) {
    if (archived || !repeat) continue
    const start = day(repeat.start)
    const step = repeat.everyDays
    const first = start + Math.max(0, Math.ceil((from - start) / step)) * step
    for (let value = first; value <= through; value += step) {
      const date = calendarDate(value)
      if (!overrides.has(id + date)) {
        rows.push({ ...occurrence({ taskId: id, origin: date }, date), date })
      }
    }
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date) || a.taskId.localeCompare(b.taskId))
}

export function getDayPlan(data: TaskData, date: LocalDate) {
  const value = day(date)
  return range(data, value, value)
}

export function getMainTask(data: TaskData, date: LocalDate) {
  return getDayPlan(data, date).find(row => row.main) ?? null
}

export function getDayProgress(data: TaskData, date: LocalDate) {
  const rows = getDayPlan(data, date)
  return { completed: rows.filter(row => row.completed).length, planned: rows.length }
}

export function getPile(data: TaskData) {
  const active = new Set(data.tasks.filter(task => !task.archived).map(task => task.id))
  return data.occurrences.filter(row => row.date === null && !row.completed && active.has(row.taskId))
}

export function getUnfinished(data: TaskData, today: LocalDate) {
  return range(data, -Infinity, day(today) - 1).filter(row => !row.completed)
}

export function getUpcoming(data: TaskData, today: LocalDate, through: LocalDate) {
  const now = day(today)
  const end = day(through)
  if (end < now) throw new RangeError('Конец периода раньше сегодняшнего дня')
  const rows = range(data, now + 1, end).filter(row => !row.completed)
  return {
    soon: rows.filter(row => day(row.date) <= now + 14),
    later: rows.filter(row => day(row.date) > now + 14),
  }
}
