import { bounds, uuid } from '../../../shared/daily'
import type { Session, Workouts } from './model'

export function history(data: Workouts, start: string, end: string) {
  bounds(end, start)
  return data.sessions.filter(s => s.date >= start && s.date <= end)
    .sort((a, b) => b.date.localeCompare(a.date))
}

export function trainingDates(data: Workouts, start: string, end: string) {
  return history(data, start, end).reverse().map(s => s.date)
}

type Best = { date: string; value: number }

function measure(row: Session['exercises'][number], date: string, previous?: Best) {
  const reps = row.sets.reduce((sum, set) => sum + set.reps, 0)
  const value = row.grams ?? Math.max(...row.sets.map(set => set.reps))
  const isRecord = previous !== undefined && value > previous.value
  return {
    date, value, isRecord, reps, sets: row.sets.length,
    unit: row.grams === null ? 'reps' as const : 'grams' as const,
    volumeGrams: row.grams === null ? null : row.grams * reps,
  }
}

function analyze(data: Workouts, start: string, end: string, exerciseId?: string) {
  bounds(end, start)
  const best = new Map<string, Best>()
  const points: ReturnType<typeof measure>[] = []
  const totals = { workouts: 0, sets: 0, records: 0 }
  // Earlier sessions establish the record baseline even outside the visible range.
  for (const session of history(data, '0001-01-01', end).reverse()) {
    const { date } = session
    if (date >= start) totals.workouts++
    for (const row of session.exercises) {
      const id = row.exerciseId
      if (exerciseId && id !== exerciseId) continue
      const previous = best.get(id)
      const point = measure(row, date, previous)
      if (!previous || point.isRecord) best.set(id, { date, value: point.value })
      if (date < start) continue
      if (exerciseId) points.push(point)
      totals.sets += point.sets
      if (point.isRecord) totals.records++
    }
  }
  return { best, points, totals }
}

export function progress(data: Workouts, exerciseId: string, start: string, end: string) {
  const id = uuid.parse(exerciseId)
  const { best, points } = analyze(data, start, end, id)
  return { best: best.get(id) ?? null, points }
}

export function summary(data: Workouts, start: string, end: string) {
  return analyze(data, start, end).totals
}

export function sessionVolume(session: Session) {
  let total: number | null = null
  for (const row of session.exercises) {
    const {volumeGrams} = measure(row, session.date)
    if (volumeGrams !== null) total = (total ?? 0) + volumeGrams
  }
  return total
}
