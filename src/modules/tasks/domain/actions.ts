import {
  day, occurrence, parseTaskId, type LocalDate, type OccurrenceKey, type Task,
  type TaskData, type TaskId, type TaskOccurrence,
} from './model'
import { getDayPlan } from './selectors'

export type NewTask = { readonly id: TaskId, readonly title: string } & (
  | { readonly date: LocalDate | null, readonly everyDays?: never }
  | { readonly date: LocalDate, readonly everyDays: number }
)

function titleOf(value: string) {
  if (!value.trim()) throw new RangeError('Название дела пустое')
  return value.trim()
}

export function createTask(data: TaskData, input: NewTask): TaskData {
  const id = parseTaskId(input.id)
  if (data.tasks.some(task => task.id === id)) throw new RangeError('UUID уже занят')
  const { date, everyDays } = input
  if (date !== null) day(date)
  if (everyDays !== undefined && (!Number.isSafeInteger(everyDays) || everyDays < 1 || date === null)) {
    throw new RangeError('Для повтора нужны дата и целый положительный интервал')
  }
  const repeat = everyDays === undefined || date === null ? null : { start: date, everyDays }
  const task = { id, title: titleOf(input.title), repeat, archived: false }
  return {
    tasks: [...data.tasks, task],
    occurrences: repeat ? data.occurrences : [...data.occurrences, occurrence({ taskId: id, origin: null }, date)],
  }
}

function findTask(data: TaskData, id: TaskId): Task {
  const task = data.tasks.find(item => item.id === id)
  if (!task) throw new RangeError('Дело не найдено')
  return task
}

export function editTask(data: TaskData, id: TaskId, title: string): TaskData {
  const target = findTask(data, id)
  if (target.archived) throw new RangeError('Дело в архиве')
  return { ...data, tasks: data.tasks.map(task => task === target ? { ...task, title: titleOf(title) } : task) }
}

export function archiveTask(data: TaskData, id: TaskId): TaskData {
  const target = findTask(data, id)
  if (target.archived) return data
  return {
    tasks: data.tasks.map(task => task === target ? { ...task, archived: true } : task),
    occurrences: data.occurrences.map(row =>
      row.taskId === id && !row.completed && row.main ? { ...row, main: false } : row),
  }
}

function resolve(data: TaskData, key: OccurrenceKey): TaskOccurrence {
  const task = findTask(data, key.taskId)
  if (task.archived) throw new RangeError('Дело в архиве')
  const stored = data.occurrences.find(row => row.taskId === key.taskId && row.origin === key.origin)
  if (stored) return stored
  if (task.repeat && key.origin !== null) {
    const offset = day(key.origin) - day(task.repeat.start)
    if (offset >= 0 && offset % task.repeat.everyDays === 0) return occurrence(key, key.origin)
  }
  throw new RangeError('Вхождение не найдено')
}

function save(data: TaskData, row: TaskOccurrence): TaskData {
  const rows = [...data.occurrences]
  const index = rows.findIndex(item => item.taskId === row.taskId && item.origin === row.origin)
  if (index < 0) rows.push(row)
  else rows[index] = row
  return { ...data, occurrences: rows }
}

export function setTaskDate(data: TaskData, key: OccurrenceKey, date: LocalDate | null): TaskData {
  const row = resolve(data, key)
  if (row.date === date) return data
  if (row.completed) throw new RangeError('Сначала отмените выполнение')
  if (date !== null && getDayPlan(data, date).some(item => item.taskId === row.taskId)) {
    throw new RangeError('На эту дату уже есть вхождение дела')
  }
  return save(data, { ...row, date, originalDate: row.originalDate ?? date, main: false })
}

export function setCompleted(data: TaskData, key: OccurrenceKey, completed: boolean): TaskData {
  const row = resolve(data, key)
  if (completed && row.date === null) throw new RangeError('Сначала назначьте делу дату')
  return row.completed === completed ? data : save(data, { ...row, completed })
}

export function setMainTask(data: TaskData, key: OccurrenceKey): TaskData {
  const row = resolve(data, key)
  if (row.date === null) throw new RangeError('У главного дела должна быть дата')
  if (row.main) return data
  const occurrences = data.occurrences.map(item =>
    item.main && item.date === row.date ? { ...item, main: false } : item)
  return save({ ...data, occurrences }, { ...row, main: true })
}
