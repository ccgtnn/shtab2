import { z } from 'zod'
import { clock, daily, localDate, mean, rating, series, uuid, type Period } from '../../../shared/daily'

const base = {
  id: uuid,
  date: localDate,
  symptoms: z.array(z.string()).optional(),
  notes: z.string().optional(),
}
const metric = rating.nullish()
const schema = z.discriminatedUnion('kind', [
  z.strictObject({
    ...base,
    kind: z.literal('metrics'),
    mood: metric,
    energy: metric,
    physical: metric,
    effectiveness: metric,
  }).refine(
    (row) =>
      [row.mood, row.energy, row.physical, row.effectiveness].some((value) => value != null) ||
      Boolean(row.notes?.trim()) ||
      Boolean(row.symptoms?.some((item) => item.trim().length > 0)),
    'Добавьте оценку, заметку или симптом',
  ),
  z.strictObject({ ...base, kind: z.literal('overall'), rating }),
])
export type Wellbeing = Readonly<z.infer<typeof schema>>
export const wellbeing = daily<Wellbeing>((value) => schema.parse(value))

export function score(row: Wellbeing | null) {
  if (!row) return null
  if (row.kind === 'overall') return row.rating
  return mean([row.mood ?? null, row.energy ?? null, row.physical ?? null, row.effectiveness ?? null])
}

export function eveningAvailable(date: string, today: string, time: string) {
  localDate.parse(date)
  localDate.parse(today)
  clock.parse(time)
  return date < today || (date === today && time >= '19:00')
}

export function wellbeingPeriod(rows: readonly Wellbeing[], end: string, period: Period) {
  const result = series(rows, end, period, (row) => {
    const metrics = row?.kind === 'metrics' ? row : null
    return {
      score: score(row),
      mood: metrics?.mood ?? null,
      energy: metrics?.energy ?? null,
      physical: metrics?.physical ?? null,
      effectiveness: metrics?.effectiveness ?? null,
    }
  })
  const average = (key: 'score' | 'mood' | 'energy' | 'physical' | 'effectiveness') =>
    mean(result.days.map((d) => d[key]))
  return {
    ...result,
    average: average('score'),
    mood: average('mood'),
    energy: average('energy'),
    physical: average('physical'),
    effectiveness: average('effectiveness'),
  }
}
