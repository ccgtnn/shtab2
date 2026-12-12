export const dayMs = 86_400_000

export function toCalendarDay(date: string): number {
  if (/^\d{4}-\d{2}-\d{2}$/.test(date) && !date.startsWith('0000')) {
    const parsed = new Date(`${date}T00:00:00.000Z`)
    if (Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date) {
      return parsed.getTime() / dayMs
    }
  }
  throw new RangeError('Ожидается календарная дата YYYY-MM-DD')
}

export function fromCalendarDay(day: number): string {
  return new Date(day * dayMs).toISOString().slice(0, 10)
}
