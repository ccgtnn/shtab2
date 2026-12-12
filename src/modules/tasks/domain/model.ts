declare const brand: unique symbol
export type TaskId = string & { readonly [brand]: true }
export type LocalDate = string

export function parseTaskId(value: string): TaskId {
  if (value.length !== 36 || !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value)) {
    throw new RangeError('Ожидается UUID дела')
  }
  return value.toLowerCase() as TaskId
}

export interface Task {
  readonly id: TaskId
  readonly title: string
  readonly repeat: { readonly start: LocalDate, readonly everyDays: number } | null
  readonly archived: boolean
}

export interface OccurrenceKey {
  readonly taskId: TaskId
  /** Для одиночного дела ключ постоянен даже до первого назначения даты. */
  readonly origin: LocalDate | null
}

export interface TaskOccurrence extends OccurrenceKey {
  readonly originalDate: LocalDate | null
  readonly date: LocalDate | null
  readonly completed: boolean
  readonly main: boolean
}

export interface TaskData {
  readonly tasks: readonly Task[]
  /** Одиночные дела и исключения из расписания. */
  readonly occurrences: readonly TaskOccurrence[]
}

export function occurrence(key: OccurrenceKey, date: LocalDate | null): TaskOccurrence {
  return { taskId: key.taskId, origin: key.origin, originalDate: date, date, completed: false, main: false }
}

// UTC используется только для арифметики календарных дней без переходов DST.
export function day(date: LocalDate): number {
  const value = Date.parse(date + 'T00:00:00Z')
  if (date.length !== 10 || !Number.isFinite(value) || new Date(value).toISOString().slice(0, 10) !== date) {
    throw new RangeError('Ожидается дата YYYY-MM-DD')
  }
  return value / 86400000
}

export function calendarDate(value: number): LocalDate {
  return new Date(value * 86400000).toISOString().slice(0, 10)
}
