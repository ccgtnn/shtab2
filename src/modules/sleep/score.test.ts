import { expect, it } from 'vitest'
import { sleep, sleepScore, resolveClock, sleepPeriod, defaultTarget, duration } from './index'

const id = '10000000-0000-4000-8000-000000000001'
function night(
  bed: string,
  wake: string,
  zone = 'UTC',
  date = '2025-01-01',
  before = '2024-12-31',
  target = defaultTarget,
) {
  const start = resolveClock(bed >= wake ? before : date, bed, zone)[0]!
  const end = resolveClock(date, wake, zone)[0]!
  return sleep.create([], { kind: 'interval', start, end, zone, id, target })[0]!
}
it.each([
  ['22:30', '08:00', 10],
  ['23:30', '09:00', 9],
  ['23:40', '07:20', 8.7],
  ['00:00', '09:30', 7],
  ['01:00', '09:00', 6],
  ['02:00', '10:00', 3],
  ['03:00', '12:00', 0],
  ['23:00', '05:00', 8],
] as const)('оценка %s → %s', (bed, wake, expected) => {
  const row = night(bed, wake)
  expect(sleepScore(row)).toBe(expected)
  expect(sleepPeriod([row], row.date, 7).rating).toBe(expected)
})
it('окно после полуночи и граница полудня', () => {
  expect(
    sleepScore(night('00:45', '09:00', 'UTC', undefined, undefined, { bed: '00:30', wake: '09:00' })),
  ).toBe(9.5)
  expect(
    sleepScore(night('12:30', '09:00', 'UTC', undefined, undefined, { bed: '12:00', wake: '09:00' })),
  ).toBe(9)
  expect(sleepScore({ kind: 'duration', id, date: '2025-01-01', minutes: 420 })).toBeNull()
})
it('DST: пропуск, два момента и фактическая длительность', () => {
  const zone = 'Europe/Berlin'
  expect(resolveClock('2024-03-31', '02:30', zone)).toEqual([])
  expect(resolveClock('2024-10-27', '02:30', zone)).toEqual([
    Date.parse('2024-10-27T00:30Z'),
    Date.parse('2024-10-27T01:30Z'),
  ])
  const spring = night('23:00', '06:00', zone, '2024-03-31', '2024-03-30')
  expect(duration(spring)).toBe(360)
  expect(sleepScore(spring)).toBe(8)
  expect(sleepScore(night('23:00', '06:00', zone, '2024-10-27', '2024-10-26'))).toBe(10)
})
it('запрещает пересечения при создании и восстановлении', () => {
  const old = night('23:00', '09:00')
  const other = {
    kind: 'interval' as const,
    id: crypto.randomUUID(),
    zone: 'UTC',
    start: Date.parse('2025-01-01T08:50Z'),
    end: Date.parse('2025-01-02T07:00Z'),
  }
  expect(() => sleep.create([old], other)).toThrow()
  expect(() => sleep.restore([old], other)).toThrow()
})

it('исправляет независимые старые пересечения по одному, не разрешает новые', () => {
  function interval(day: number, hour: number) {
    const start = Date.UTC(2025, 0, day, hour)
    return sleep.create([], {
      kind: 'interval', id: crypto.randomUUID(), start,
      end: Date.UTC(2025, 0, day + 1, 7), zone: 'UTC',
    })[0]!
  }
  const rows = [interval(1, 23), interval(2, 6), interval(3, 23), interval(4, 6)]
  const next = interval(2, 7)
  const fixed = sleep.edit(rows, rows[1]!.id, { ...next, id: rows[1]!.id })
  expect(fixed).toHaveLength(4)
  expect(() => sleep.create(fixed, interval(5, 6))).toThrow()
  expect(() => sleep.restore(fixed, interval(5, 6))).toThrow()
  expect(sleep.create(fixed, interval(5, 7))).toHaveLength(5)
})
