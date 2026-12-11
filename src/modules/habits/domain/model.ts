declare const habitIdBrand: unique symbol
export type HabitId = string & { readonly [habitIdBrand]: true }

export function parseHabitId(value: string): HabitId {
  if (value.length !== 36 || !/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(value)) {
    throw new RangeError('Ожидается UUID привычки')
  }
  return value.toLowerCase() as HabitId
}

export type LocalDate = string
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

export type HabitSchedule =
  | { readonly kind: 'daily' }
  | { readonly kind: 'weekly'; readonly weekdays: readonly [Weekday, ...Weekday[]] }
  | { readonly kind: 'interval'; readonly every: number }

export interface HabitPause {
  readonly from: LocalDate
  readonly until: LocalDate
}

export interface HabitScheduleVersion {
  readonly effectiveFrom: LocalDate
  readonly schedule: HabitSchedule
  readonly pauses?: readonly HabitPause[]
}

export type HabitMarkType = 'check' | 'rating'

export interface Habit {
  readonly id: HabitId
  readonly name: string
  /** Фиксируется при создании привычки с этим UUID. */
  readonly markType: HabitMarkType
  /** Фиксируется при создании привычки с этим UUID. */
  readonly direction: 'helpful' | 'harmful'
  readonly startsOn: LocalDate
  readonly archivedOn: LocalDate | null
  readonly scheduleVersions: readonly HabitScheduleVersion[]
  readonly color: string
  readonly iconId: string
}

export type HabitRating = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10
export type HabitMarkValue = boolean | HabitRating

export interface HabitMark {
  readonly habitId: HabitId
  readonly date: LocalDate
  readonly value: HabitMarkValue
}

export type DateRelation = 'past' | 'today' | 'future'
export type HabitDayStatus = 'unplanned' | 'pending' | 'missed' | 'done' | 'harmful'

export interface HabitDay {
  readonly habit: Habit
  readonly date: LocalDate
  readonly relation: DateRelation
  readonly scheduled: boolean
  readonly mark: HabitMark | null
  readonly status: HabitDayStatus
}

export interface HabitDisciplineInput {
  readonly planned: number
  readonly done: number
  readonly harmful: number
}

export interface HabitsDay {
  readonly date: LocalDate
  readonly habits: readonly HabitDay[]
  readonly discipline: HabitDisciplineInput
}
