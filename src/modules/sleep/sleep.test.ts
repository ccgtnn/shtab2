import { expect, it } from 'vitest'
import { sleep, duration, sleepPeriod, lastNight, monthCalendar, targetWindow } from './index'

const night = {
  kind: 'interval' as const,
  id: '00000000-0000-4000-8000-000000000001',
  start: Date.parse('2023-12-31T23:40Z'),
  end: Date.parse('2024-01-01T07:20Z'),
  zone: 'UTC',
  rating: 0,
}
const rows = sleep.create([], night)
const id = '00000000-0000-4000-8000-000000000002'

it('дата пробуждения, правка через границу года и восстановление', () => {
  expect(duration(rows[0]!)).toBe(460)
  const edited = sleep.edit(Object.freeze(rows), night.id, { ...night, zone: 'America/Los_Angeles' })
  expect(lastNight(edited, '2023-12-31')?.date).toBe('2023-12-31')
  expect(sleep.on(rows, '2024-01-01')).toBeTruthy()
  expect(sleep.on(edited, '2024-01-01')).toBeNull()
  expect(sleep.restore(sleep.remove(rows, night.id), rows[0]!)).toEqual(rows)
  expect(() => sleep.create(rows, { ...night, id })).toThrow()
  expect(targetWindow('23:30', '07:00')).toEqual({ bed: '23:30', wake: '07:00' })
  expect(() => targetWindow('24:00', '07:00')).toThrow()
})
it.each([
  { day: '03-31', before: '+01:00', after: '+02:00', minutes: 180 },
  { day: '10-27', before: '+02:00', after: '+01:00', minutes: 300 },
])('DST Berlin $day', ({ day, before, after, minutes }) => {
  const list = sleep.create([], {
    ...night,
    zone: 'Europe/Berlin',
    start: Date.parse('2024-' + day + 'T00:30' + before),
    end: Date.parse('2024-' + day + 'T04:30' + after),
  })
  expect(duration(list[0]!)).toBe(minutes)
  expect(sleepPeriod(list, '2024-' + day, 7).wake).toBe(270)
})
it('полночь, пропуск и високосный февраль', () => {
  const a = sleep.create([], {
    ...night,
    start: Date.parse('2024-02-27T23:30Z'),
    end: Date.parse('2024-02-28T07:00Z'),
  })
  const b = sleep.create(a, {
    ...night,
    id,
    start: Date.parse('2024-02-29T00:30Z'),
    end: Date.parse('2024-02-29T07:00Z'),
    rating: 8.5,
  })
  const result = sleepPeriod(b, '2024-02-29', '2024-02-27')
  expect(result).toMatchObject({ bed: 0, wake: 420, minutes: 420, rating: 4.25, coverage: 2 / 3 })
  expect(result.days.map((d) => d.bed)).toEqual([null, 1410, 1470])
  expect(monthCalendar(b, '2024-02')).toHaveLength(29)
  expect(sleepPeriod([], '2024-03-01', 14).minutes).toBeNull()
})
it('только длительность и неверные интервалы', () => {
  const old = sleep.create([], { kind: 'duration', id, date: '2024-01-01', minutes: 400 })
  expect(sleepPeriod(old, '2024-01-01', 30)).toMatchObject({
    minutes: 400,
    bed: null,
    wake: null,
    rating: null,
  })
  for (const bad of [{ end: night.start }, { end: 0 }, { zone: 'bad' }, { rating: 11 }, { start: NaN }])
    expect(() => sleep.create([], { ...night, ...bad })).toThrow()
})
it('перенос пробуждения через границу месяца с проверкой занятой даты', () => {
  const moved = { ...night, start: Date.parse('2024-01-31T23:00Z'), end: Date.parse('2024-02-01T07:00Z') }
  const updated = sleep.edit(rows, night.id, moved)
  expect(updated[0]?.date).toBe('2024-02-01')
  expect(() => sleep.edit(sleep.create(rows, { ...moved, id }), night.id, moved)).toThrow()
  expect(() => sleep.create([], { ...night, date: '2024-01-02' })).toThrow()
  expect(duration(sleep.on(rows, '2024-01-02'))).toBeNull()
})
