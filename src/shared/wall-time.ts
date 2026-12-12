import { clock, localDate } from './daily'
import { dayMs, toCalendarDay } from './calendar'
export function localTime(ms: number, zone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    era: 'short',
  }).formatToParts(ms)
  const get = (type: string) => parts.find((p) => p.type === type)!.value
  if (get('era') !== 'AD') throw new RangeError('Дата вне диапазона')
  const date = localDate.parse([get('year').padStart(4, '0'), get('month'), get('day')].join('-'))
  return { date, minutes: Number(get('hour')) * 60 + Number(get('minute')) + Number(get('second')) / 60 }
}

const minute = 60000
export function clockMinutes(time: string) {
  clock.parse(time)
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3))
}

// Wall clock represented on a linear calendar axis, independent of the host zone.
export function wall(ms: number, zone: string) {
  const { date, minutes } = localTime(ms, zone)
  return toCalendarDay(date) * dayMs + Math.round(minutes * minute) + (((ms % 1000) + 1000) % 1000)
}

// Try the offsets on both sides of a transition. Only exact round trips survive.
export function resolveClock(date: string, time: string, zone: string) {
  const requested = toCalendarDay(localDate.parse(date)) * dayMs + clockMinutes(time) * minute
  const matches = new Set<number>()
  for (const delta of [-dayMs, 0, dayMs]) {
    const sample = requested + delta
    const candidate = requested - (wall(sample, zone) - sample)
    if (wall(candidate, zone) === requested) matches.add(candidate)
  }
  return [...matches].sort((a, b) => a - b)
}
