import { z } from 'zod'
import { localDate, uuid } from '../../../shared/daily'

const homeSet = z.strictObject({
  id: uuid, date: localDate, exercise: z.enum(['pushups', 'squats']),
  reps: z.int().positive().max(9999),
}).readonly()
const set = z.strictObject({ id: uuid, reps: z.int().positive().max(999) }).readonly()
const exercise = z.strictObject({
  exerciseId: uuid, name: z.string().trim().min(1),
  grams: z.int().positive().max(1_000_000).multipleOf(10).nullable(),
  sets: z.array(set).min(1).max(50).readonly(),
}).readonly()
const session = z.strictObject({
  id: uuid, date: localDate, exercises: z.array(exercise).min(1).max(50).readonly(),
}).readonly()
const schema = z.strictObject({
  home: z.array(homeSet).readonly(), sessions: z.array(session).readonly(),
}).readonly()

export type HomeSet = z.infer<typeof homeSet>
export type Session = z.infer<typeof session>
export type Workouts = z.infer<typeof schema>

function claim(keys: Set<string>, key: string) {
  if (keys.has(key)) throw new RangeError('Дубликат: ' + key)
  keys.add(key)
}

export function parseWorkouts(input: unknown): Workouts {
  const data = schema.parse(input)
  const ids = new Set<string>()
  const dates = new Set<string>()
  const weighted = new Map<string, boolean>()
  for (const row of data.home) claim(ids, row.id)
  for (const workout of data.sessions) {
    claim(ids, workout.id)
    claim(dates, workout.date)
    const seen = new Set<string>()
    for (const { exerciseId, grams, sets } of workout.exercises) {
      claim(seen, exerciseId)
      if (!weighted.has(exerciseId)) {
        claim(ids, exerciseId)
        weighted.set(exerciseId, grams !== null)
      } else if (weighted.get(exerciseId) !== (grams !== null)) {
        throw new RangeError('Нельзя смешивать вес и повторы одного упражнения')
      }
      for (const item of sets) claim(ids, item.id)
    }
  }
  return data
}

function operations<T extends HomeSet | Session>(key: 'home' | 'sessions') {
  function create(data: Workouts, row: T) {
    return parseWorkouts({ ...data, [key]: [...data[key], row] })
  }
  function replace(data: Workouts, id: string, row?: T) {
    const target = uuid.parse(id)
    if (row && uuid.parse(row.id) !== target) throw new RangeError('Нельзя изменить UUID')
    const rows = [...data[key]]
    const index = rows.findIndex(item => item.id === target)
    if (index < 0) throw new RangeError('Запись не найдена')
    rows.splice(index, 1, ...row ? [row] : [])
    return parseWorkouts({ ...data, [key]: rows })
  }
  return {
    create, restore: create,
    edit: (data: Workouts, id: string, row: T) => replace(data, id, row),
    remove: (data: Workouts, id: string) => replace(data, id),
  }
}

export const home = operations<HomeSet>('home')
export const strength = operations<Session>('sessions')
