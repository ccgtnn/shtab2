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

export function dateKey(d: Date) {
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
export function shift(key:string, delta:number) {
  const d=new Date(key+'T12:00:00')
  d.setDate(d.getDate()+delta)
  return dateKey(d)
}
