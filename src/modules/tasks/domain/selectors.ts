import { calendarDate, day, occurrence, type LocalDate, type TaskData, type TaskOccurrence } from './model'

type Dated = TaskOccurrence & { readonly date: LocalDate }

type UnfinishedPage = { limit: number, exclude?: LocalDate }
type RangeOptions = { upcoming?: { next: LocalDate | null }, unfinished?: UnfinishedPage }

function range(data: TaskData, from: number, through: number, options: RangeOptions = {}): Dated[] {
  const { upcoming: page, unfinished } = options
  const rows: Dated[] = []
  // Keep only the earliest requested rows. Equal dates retain their original order.
  function add(row: Dated) {
    if (!unfinished) {
      rows.push(row)
      return
    }
    if (row.completed || row.date === unfinished.exclude) return
    let index = rows.length
    while (index && rows[index - 1]!.date > row.date) index--
    if (index >= unfinished.limit) return
    rows.splice(index, 0, row)
    if (rows.length > unfinished.limit) rows.pop()
  }

  const active = new Set(data.tasks.filter(task => !task.archived).map(task => task.id))
  const overrides = new Set<string>()
  for (const row of data.occurrences) {
    if (row.origin !== null) overrides.add(row.taskId + row.origin)
    if (row.date === null || (!row.completed && !active.has(row.taskId))) continue
    const value = day(row.date)
    if (value >= from && (page || value <= through)) add({ ...row, date: row.date })
  }
  for (const { id, repeat, archived } of data.tasks) {
    if (archived || !repeat) continue
    const start = day(repeat.start)
    const step = repeat.everyDays
    const first = start + Math.max(0, Math.ceil((from - start) / step)) * step
    const limit = page ? day('9999-12-31') : through
    for (let value = first; value <= limit; value += step) {
      const date = calendarDate(value)
      // Later dates of this series cannot displace any row in the full page.
      if (unfinished && rows.length === unfinished.limit && date >= rows.at(-1)!.date) break
      if (!overrides.has(id + date)) {
        // Look ahead only to the next non-overridden date of each series.
        if (page && value > through) {
          if (!page.next || date < page.next) page.next = date
          break
        }
        add({ ...occurrence({ taskId: id, origin: date }, date), date })
      }
    }
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date))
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

export function getUnfinished(data: TaskData, today: LocalDate, unfinished?: UnfinishedPage) {
  if (unfinished) {
    if (!Number.isSafeInteger(unfinished.limit) || unfinished.limit < 1) throw new RangeError('Неверный размер страницы')
    return range(data, -Infinity, day(today) - 1, { unfinished })
  }
  return range(data, -Infinity, day(today) - 1).filter(row => !row.completed)
}

export function getUpcoming(data: TaskData, today: LocalDate, through: LocalDate, includeAllStored = false) {
  const now = day(today)
  const end = day(through)
  if (end < now) throw new RangeError('Конец периода раньше сегодняшнего дня')
  const page: { next: LocalDate | null } | undefined = includeAllStored ? { next: null } : undefined
  const rows = range(data, now + 1, end, { upcoming: page }).filter(row => !row.completed)
  return {
    next: page?.next,
    soon: rows.filter(row => day(row.date) <= now + 14),
    later: rows.filter(row => day(row.date) > now + 14),
  }
}
