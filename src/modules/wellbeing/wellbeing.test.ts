import { it, expect } from 'vitest'
import { wellbeing, score, eveningAvailable, wellbeingPeriod } from './index'

const date = '2024-01-02'
const id = '00000000-0000-4000-8000-000000000001'
const entry = { kind: 'metrics' as const, id, date, mood: 0, energy: 4, physical: 7, effectiveness: 9 }
const rows = wellbeing.create([], entry)

it('полная и частичная оценка, замена и среднее по дням', () => {
  expect(score(rows[0]!)).toBe(5)
  const edited = wellbeing.edit(rows, id, {
    kind: 'metrics',
    id,
    date,
    mood: 0,
    energy: 4,
    physical: 7,
    notes: 'тест',
    symptoms: ['A'],
  })
  expect(score(edited[0]!)).toBe(11 / 3)
  const history = wellbeing.create(edited, {
    kind: 'overall',
    id: id.replace(/1$/, '2'),
    date: '2024-01-01',
    rating: 8,
  })
  expect(wellbeingPeriod(history, date, 7)).toMatchObject({
    mood: 0,
    effectiveness: null,
    average: (11 / 3 + 8) / 2,
    coverage: 2 / 7,
  })
  expect(score(wellbeing.create([], { kind: 'metrics', id, date, notes: 'A' })[0]!)).toBeNull()
  expect(wellbeing.restore(wellbeing.remove(rows, id), rows[0]!)).toEqual(rows)
})
it('вечер и проверка ввода', () => {
  expect(eveningAvailable(date, date, '18:59')).toBe(false)
  expect(eveningAvailable(date, date, '19:00')).toBe(true)
  expect(eveningAvailable(date, '2024-01-03', '01:00')).toBe(true)
  for (const mood of [-1, 11, NaN, Infinity]) expect(() => wellbeing.create([], { ...entry, mood })).toThrow()
})
