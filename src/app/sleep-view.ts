import { clockMinutes, defaultTarget, localTime, type Night, type Target } from '../modules/sleep'
import { toCalendarDay } from '../shared/calendar'

export function time(value: number | null) {
  if (value === null) return '—'
  const minutes = ((Math.round(value) % 1440) + 1440) % 1440
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
}
export const points = (v: number | null) => (v === null ? '—' : Number(v.toFixed(1)).toLocaleString('ru-RU'))
export function lengthText(value: number | null) {
  if (value === null) return '—'
  const m = Math.round(value)
  return Math.floor(m / 60) + ' ч ' + (m % 60) + ' мин'
}
export function label(date: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' }) {
  return new Date(date + 'T12:00Z').toLocaleDateString('ru-RU', { ...options, timeZone: 'UTC' })
}
export function times(row: Night | null) {
  if (row?.kind !== 'interval') return { bed: '—', wake: '—' }
  return {
    bed: time(localTime(row.start, row.zone).minutes),
    wake: time(localTime(row.end, row.zone).minutes),
  }
}
export function heat(score: number | null, record: boolean) {
  if (score === null) return record ? '#35394c' : '#202432'
  return score < 5 ? '#593640' : score < 7 ? '#5e4e33' : score < 9 ? '#3d5949' : '#286556'
}
export function timeline(row: Night | null, target: Target) {
  const goal = clockMinutes(target.bed)
  const left = goal >= 720 ? goal - 1440 : goal
  const right = clockMinutes(target.wake)
  let start = left,
    end = right
  if (row?.kind === 'interval') {
    const bed = localTime(row.start, row.zone)
    start = bed.minutes + (toCalendarDay(bed.date) - toCalendarDay(row.date)) * 1440
    end = localTime(row.end, row.zone).minutes
  }
  const min = Math.floor(Math.min(-180, start, left) / 180) * 180
  const max = Math.ceil(Math.max(720, end, right) / 180) * 180
  const pos = (v: number) => ((v - min) / (max - min)) * 100 + '%'
  const bar = (a: number, b: number) => ({ left: pos(a), width: pos(b + min - a) })
  return {
    goal: bar(left, right),
    actual: bar(start, Math.max(start, end)),
    ticks: Array.from({ length: 6 }, (_, i) => time(min + (i * (max - min)) / 5)),
  }
}

export function demoNights(today: string, shift: (date: string, n: number) => string) {
  const rows: Night[] = []
  for (let i = 0; i < 60; i++) {
    if (i % 13 === 8 || i === 17) continue
    const date = shift(today, -i)
    const midnight = Date.parse(date + 'T00:00Z')
    const start = midnight + [-20, -60, 30, 35, -15, 70, -55, -45, 0, 65, 120, 95, 10][i % 13]! * 60000
    const end = midnight + [440, 425, 510, 480, 495, 570, 460, 530, 500, 600, 620][i % 11]! * 60000
    rows.push({
      kind: 'interval',
      id: crypto.randomUUID(),
      date,
      zone: 'UTC',
      start,
      end,
      target: defaultTarget,
    })
  }
  return rows
}
