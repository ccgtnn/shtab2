import { expect, it } from 'vitest'
import { weight, history, recent, latest, previous, change, chart } from './index'

const a = { id: '00000000-0000-4000-8000-000000000001', date: '2024-01-01', grams: 70500 }
const b = { ...a, id: a.id.replace(/1$/, '2'), date: '2024-01-07', grams: 70100 }
const c = { ...a, id: a.id.replace(/1$/, '3'), date: '2024-01-30', grams: 70600 }
const rows = Object.freeze(weight.create(weight.create(weight.create([], b), a), c))
it('редкие замеры, границы и пустые дни', () => {
  expect(latest([], a.date)).toBeNull()
  expect(previous(rows, a.date)).toBeNull()
  expect(previous(rows, b.date)).toEqual(a)
  expect(latest(rows, '2024-01-29')).toEqual(b)
  expect(change(rows, b.date, 7)).toBe(-400)
  expect(change(rows, '2024-01-08', 7)).toBeNull()
  expect(change(rows, c.date, 30)).toBe(100)
  expect(chart(rows, c.date, 30)).toEqual([a, b, c])
  expect(chart(rows, c.date, 7)).toEqual([c])
  expect(recent(rows, c.date, 2)).toEqual([c, b])
  expect(history(rows)).toEqual([c, b, a])
})
it('уникальность и неизменяемость', () => {
  expect(() => weight.create(rows, a)).toThrow()
  expect(() => weight.edit(rows, a.id, { ...a, date: b.date })).toThrow()
  expect(weight.edit(rows, a.id, { ...a, grams: 71000 })).toHaveLength(3)
  expect(weight.on(rows, a.date)).toEqual(a)
  const removed = weight.remove(rows, a.id)
  expect(() => weight.restore(rows, a)).toThrow()
  expect(history(weight.restore(removed, a))).toEqual(history(rows))
  for (const grams of [0, -1, 1.5, Infinity]) expect(() => weight.create([], { ...a, grams })).toThrow()
  for (const bad of [{ date: '2023-02-29' }, { id: 'x' }])
    expect(() => weight.create([], { ...a, ...bad })).toThrow()
})
