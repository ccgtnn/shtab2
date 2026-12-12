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

it('отклоняет пустые показатели при создании, правке и восстановлении', () => {
  const empty = { kind: 'metrics' as const, id, date }
  expect(() => wellbeing.create([], empty)).toThrow()
  expect(() => wellbeing.edit(rows, id, { ...empty, mood: null, notes: '  ', symptoms: ['', ' \t'] })).toThrow()
  expect(() => wellbeing.restore([], { ...empty, symptoms: [] })).toThrow()
})

it('ноль даёт оценку, а заметки и симптомы без оценок дают только покрытие', () => {
  const zero = wellbeing.create([], { kind: 'metrics', id, date, energy: 0 })
  expect(score(zero[0]!)).toBe(0)
  const notes = wellbeing.create([], { kind: 'metrics', id, date, notes: ' Запись ' })
  const text = wellbeing.create(notes, {
    kind: 'metrics', id: id.replace(/1$/, '2'), date: '2024-01-01', symptoms: [' ', ' A '],
  })
  expect(wellbeingPeriod(text, date, 7)).toMatchObject({ coverage: 2 / 7, average: null })
  const mixed = wellbeing.create(text, { ...entry, id: id.replace(/1$/, '3'), date: '2024-01-03' })
  expect(wellbeingPeriod(mixed, '2024-01-03', 7)).toMatchObject({ coverage: 3 / 7, average: 5 })
})
