export interface Day {
  previous: number
  planned: number
  done: number
  harmful: number
  closed: boolean
}

export function disciplineDay({ previous, planned, done, harmful, closed }: Day): number {
  if (!Number.isFinite(previous) || previous < 0 || previous > 100 ||
      ![planned, done, harmful].every(n => Number.isSafeInteger(n) && n >= 0) ||
      done > planned || typeof closed !== 'boolean') throw new RangeError('Некорректные данные дня')
  const base = planned ? (100 * done / planned - previous) / 10 : 0
  const change = (closed ? base : Math.max(0, base)) - 3 * harmful
  return Math.min(100, Math.max(0, previous + Math.max(-10, change)))
}
