import { expect, it } from 'vitest'
import { parseHabitId, setHabitMark, setHabitSchedule, type Habit, type HabitMark } from '../habits'
import { calculateDiscipline, disciplineDay } from './index'

const start = '2024-02-28'
const leapDay = '2024-02-29'
const march = '2024-03-01'
const tomorrow = '2024-03-02'

const daily: Habit = {
  id: parseHabitId('8a32cf32-1e07-4908-b8fd-403221000001'),
  name: 'Чтение', direction: 'helpful', markType: 'check', color: '#000000', iconId: 'check',
  startsOn: start, archivedOn: null,
  scheduleVersions: [{ effectiveFrom: start, schedule: { kind: 'daily' } }],
}
const harmful: Habit = {
  ...daily, id: parseHabitId('8a32cf32-1e07-4908-b8fd-403221000002'),
  direction: 'harmful',
  scheduleVersions: [{ effectiveFrom: start, schedule: { kind: 'weekly', weekdays: [1] } }],
}

it('возвращает историю и детализацию по реальным отметкам, закрывая день после полуночи', () => {
  const marks = setHabitMark(harmful, setHabitMark(daily, [], start, true, leapDay), leapDay, true, leapDay)
  const input = { habits: [daily, harmful], marks }
  const before = calculateDiscipline(input, { today: leapDay })
  expect(before.currentIndex).toBe(52)
  expect(before.dayChange).toBe(-3)
  expect(before.day(leapDay)).toMatchObject({
    previous: 55, index: 52, closed: false, helpfulChange: 0, harmfulChange: -3,
    planned: 1, done: 0, harmful: 1, missed: 0,
  })
  expect(before.day(march)).toBeNull()
  expect(before.day('2024-02-27')).toBeNull()

  const after = calculateDiscipline(input, { today: march })
  const closed = disciplineDay({ previous: 55, planned: 1, done: 0, harmful: 1, closed: true })
  expect(after.currentIndex).toBe(closed)
  expect(after.dayChange).toBe(0)
  expect(after.day(leapDay)).toMatchObject({ index: closed, closed: true, missed: 1 })
  expect(after.history('2024-02-27', tomorrow).map(item => item.date)).toEqual([start, leapDay, march])
  expect(after.heatmap(leapDay, tomorrow)).toEqual([
    { date: leapDay, index: closed, change: closed - 55, planned: 1, done: 0, harmful: 1 },
    { date: march, index: closed, change: 0, planned: 1, done: 0, harmful: 0 },
  ])
})

it('сохраняет индекс в выходные, на паузе и после архива и ограничивает штраф до 10', () => {
  const weekly: Habit = {
    ...daily, archivedOn: tomorrow,
    scheduleVersions: [{ effectiveFrom: start, schedule: { kind: 'weekly', weekdays: [3] } }],
  }
  const changed = setHabitSchedule(weekly, {
    effectiveFrom: march, schedule: { kind: 'daily' },
    pauses: [{ from: march, until: tomorrow }],
  }, march)
  const completed = setHabitMark(changed, [], start, true, tomorrow)
  const badHabits = Array.from({ length: 5 }, (_, n) => ({
    ...harmful, id: parseHabitId('8a32cf32-1e07-4908-b8fd-40322100001' + n),
  }))
  const marks = badHabits.reduce<readonly HabitMark[]>(
    (all, habit) => setHabitMark(habit, all, march, true, tomorrow), completed,
  )
  const series = calculateDiscipline({ habits: [changed, ...badHabits], marks }, { today: tomorrow })
  expect(series.history(start, tomorrow).map(day => [day.planned, day.harmful, day.index])).toEqual([
    [1, 0, 55], [0, 0, 55], [0, 5, 45], [0, 0, 45],
  ])
})

it('пересчитывает следующие дни после исправления, не округляя промежуточные значения', () => {
  const first = setHabitMark(daily, [], start, true, march)
  const marks = setHabitMark(daily, first, march, true, march)
  const options = { today: march }
  const initial = calculateDiscipline({ habits: [daily], marks }, options)
  const corrected = setHabitMark(daily, marks, leapDay, true, march)
  const calculate = () => calculateDiscipline({ habits: [daily], marks: corrected }, options)
  const final = calculate()
  expect(initial.currentIndex).toBeCloseTo(54.55, 12)
  expect(final.currentIndex).toBeCloseTo(63.55, 12)
  expect(final.history(start, march)).toEqual(calculate().history(start, march))
  expect(final.change7).toBeCloseTo(13.55, 12)
  expect(final.change30).toBe(final.change7)
})

it('сравнивает календарные окна с индексом перед ними и учитывает границу наблюдения', () => {
  const today = '2024-04-01'
  const options = { today, trackingFrom: march }
  const source = { habits: [daily], marks: setHabitMark(daily, [], leapDay, true, today) }
  const series = calculateDiscipline(source, options)
  expect(series.day(leapDay)).toBeNull()
  expect(series.day(march)?.previous).toBe(50)
  expect(series.change7).toBe(series.currentIndex! - series.day('2024-03-25')!.index)
  expect(series.change30).toBe(series.currentIndex! - series.day('2024-03-02')!.index)
  const empty = calculateDiscipline(source, { today: leapDay, trackingFrom: march })
  expect([empty.currentIndex, empty.dayChange, empty.change7, empty.change30]).toEqual([null, null, null, null])
  expect(empty.heatmap(start, tomorrow)).toEqual([])
})
