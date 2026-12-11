import { describe, expect, it } from 'vitest'
import {
  clearHabitMark,
  getHabitDay,
  getHabitDisciplineInput,
  getHabitsForDate,
  getHabitsForPeriod,
  isHabitScheduled,
  parseHabitId,
  getNextHabitDate,
  replaceHabit,
  setHabitMark,
  setHabitSchedule,
  type Habit,
} from './index'

const habit: Habit = {
  id: parseHabitId('e241b8bc-1ef1-4a64-884d-303e52b80001'),
  name: 'Чтение',
  markType: 'check',
  direction: 'helpful',
  startsOn: '2023-12-30',
  archivedOn: null,
  color: '#2468ac',
  iconId: 'book',
  scheduleVersions: [{ effectiveFrom: '2023-12-30', schedule: { kind: 'daily' } }],
}
const today = '2024-03-01'

it('заменяет привычку новым UUID, сохраняя тип, направление и отметки в архиве', () => {
  const yesterday = '2024-02-29'
  const marks = setHabitMark(habit, [], yesterday, true, today)
  const next: Habit = {
    ...habit,
    id: parseHabitId('e241b8bc-1ef1-4a64-884d-303e52b80005'),
    markType: 'rating',
    direction: 'harmful',
    startsOn: today,
    scheduleVersions: [{ effectiveFrom: today, schedule: { kind: 'daily' } }],
  }
  const { archived, replacement } = replaceHabit(habit, next, today)
  expect(archived).toEqual({ ...habit, archivedOn: today })
  expect(replacement).toEqual(next)
  expect(getHabitDay(archived, marks, yesterday, today).status).toBe('done')
  expect(getHabitDay(replacement, marks, yesterday, today).mark).toBeNull()
  expect(() => replaceHabit(habit, { ...next, id: habit.id }, today)).toThrow(RangeError)
  expect(() => replaceHabit(habit, { ...next, startsOn: yesterday }, today)).toThrow(RangeError)
})

it('проверяет UUID и нормализует регистр', () => {
  expect(parseHabitId(habit.id.toUpperCase())).toBe(habit.id)
  expect(() => parseHabitId('00000000-0000-0000-0000-00000000000z')).toThrow(RangeError)
})

describe('расписание', () => {
  it('считает интервалы от начала через границы года, месяца и високосный день', () => {
    const interval: Habit = {
      ...habit,
      scheduleVersions: [{ effectiveFrom: habit.startsOn, schedule: { kind: 'interval', every: 2 } }],
    }
    expect(isHabitScheduled(interval, '2023-12-28')).toBe(false)
    expect(isHabitScheduled(interval, '2023-12-30')).toBe(true)
    expect(isHabitScheduled(interval, '2023-12-31')).toBe(false)
    expect(isHabitScheduled(interval, '2024-01-01')).toBe(true)
    expect(isHabitScheduled(interval, '2024-02-28')).toBe(true)
    expect(isHabitScheduled(interval, '2024-02-29')).toBe(false)
    expect(isHabitScheduled(interval, '2024-03-01')).toBe(true)
  })

  it('учитывает ISO-дни недели и границы временной паузы', () => {
    const weekdays: Habit = {
      ...habit,
      scheduleVersions: [{
        effectiveFrom: habit.startsOn,
        schedule: { kind: 'weekly', weekdays: [1, 4, 7] },
        pauses: [{ from: '2024-02-29', until: '2024-03-03' }],
      }],
    }
    expect(isHabitScheduled(weekdays, '2024-02-25')).toBe(true)
    expect(isHabitScheduled(weekdays, '2024-02-26')).toBe(true)
    expect(isHabitScheduled(weekdays, '2024-02-27')).toBe(false)
    expect(isHabitScheduled(weekdays, '2024-02-29')).toBe(false)
    expect(isHabitScheduled(weekdays, '2024-03-03')).toBe(true)
    expect(getHabitDay(weekdays, [], '2024-02-29', today).status).toBe('unplanned')
  })

  it('возобновляет интервальное расписание с исходной фазой после паузы', () => {
    const paused = setHabitSchedule(habit, {
      effectiveFrom: '2024-02-27',
      schedule: { kind: 'interval', every: 2 },
      pauses: [{ from: '2024-02-28', until: '2024-03-01' }],
    }, '2024-02-27')
    expect(isHabitScheduled(paused, '2024-02-27')).toBe(false)
    expect(isHabitScheduled(paused, '2024-02-28')).toBe(false)
    expect(isHabitScheduled(paused, '2024-03-01')).toBe(true)
  })

  it('сохраняет историю расписания и отметок до изменения и архивирования', () => {
    const marks = setHabitMark(habit, [], '2024-02-29', true, today)
    const version = {
      effectiveFrom: today,
      schedule: { kind: 'weekly', weekdays: [1] },
    } as const
    const changed = setHabitSchedule(habit, version, today)
    const archived = { ...changed, archivedOn: '2024-03-04' }
    expect(habit.scheduleVersions).toHaveLength(1)
    expect(setHabitSchedule(changed, version, today).scheduleVersions).toHaveLength(2)
    expect(getHabitDay(archived, marks, '2024-02-29', '2024-03-05').status).toBe('done')
    expect(isHabitScheduled(archived, today)).toBe(false)
    expect(isHabitScheduled(changed, '2024-03-04')).toBe(true)
    expect(isHabitScheduled(archived, '2024-03-04')).toBe(false)
    expect(() => setHabitSchedule(changed, { ...version, effectiveFrom: '2024-02-29' }, today))
      .toThrow(RangeError)
  })

  it('отклоняет неверную календарную дату и интервал', () => {
    expect(() => isHabitScheduled(habit, '2023-02-29')).toThrow(RangeError)
    expect(() => isHabitScheduled(habit, '2024-2-09')).toThrow(RangeError)
    expect(() => setHabitSchedule(habit, {
      effectiveFrom: today, schedule: { kind: 'interval', every: 0 },
    }, today)).toThrow(RangeError)
    expect(() => setHabitSchedule(habit, {
      effectiveFrom: today,
      schedule: { kind: 'daily' },
      pauses: [{ from: today, until: today }],
    }, today)).toThrow(RangeError)
  })
})

describe('дневные отметки и дисциплина', () => {
  const rated: Habit = {
    ...habit, id: parseHabitId('e241b8bc-1ef1-4a64-884d-303e52b80002'), markType: 'rating',
  }
  const harmful: Habit = {
    ...rated, id: parseHabitId('e241b8bc-1ef1-4a64-884d-303e52b80003'), direction: 'harmful',
  }

  it('изменяет и снимает отметку, различая false и отсутствие записи', () => {
    const checked = setHabitMark(habit, [], today, true, today)
    const extra = setHabitMark(rated, checked, today, 1, today)
    const unchecked = setHabitMark(habit, extra, today, false, today)
    expect(checked[0]?.value).toBe(true)
    expect(unchecked).toHaveLength(2)
    expect(getHabitDay(habit, unchecked, today, today)).toMatchObject({ status: 'pending', mark: { value: false } })
    const cleared = clearHabitMark(habit, unchecked, today, today)
    expect(cleared).toEqual(extra.filter(mark => mark.habitId === rated.id))
    expect(getHabitDay(habit, cleared, today, today).mark).toBeNull()
    expect(clearHabitMark(habit, cleared, today, today)).toEqual(cleared)
  })

  it('принимает обе границы оценки и отклоняет недопустимые значения', () => {
    for (const value of [1, 10]) {
      const marks = setHabitMark(rated, [], today, value, today)
      expect(getHabitDay(rated, marks, today, today).status).toBe('done')
    }
    for (const value of [0, 11, 1.5, NaN, Infinity, true]) {
      expect(() => setHabitMark(rated, [], today, value, today)).toThrow(RangeError)
    }
    expect(() => setHabitMark(habit, [], today, 1, today)).toThrow(RangeError)
  })

  it('различает прошлое, текущую дату и будущее и запрещает будущие отметки', () => {
    const tomorrow = '2024-03-02'
    expect(getHabitDay(habit, [], '2024-02-29', today)).toMatchObject({ relation: 'past', status: 'missed' })
    expect(getHabitDay(habit, [], today, today)).toMatchObject({ relation: 'today', status: 'pending' })
    expect(getHabitDay(habit, [], tomorrow, today)).toMatchObject({ relation: 'future', status: 'pending' })
    expect(getHabitDay(harmful, [], '2024-02-29', today).status).toBe('pending')
    expect(() => setHabitMark(habit, [], tomorrow, true, today)).toThrow(RangeError)
    expect(() => clearHabitMark(habit, [], tomorrow, today)).toThrow(RangeError)
    expect(() => setHabitMark(habit, [], '2023-12-29', true, today)).toThrow(RangeError)
  })

  it('строит список и сводку с единственным учётом вредной привычки', () => {
    const date = '2024-02-29'
    const later = { ...habit, id: parseHabitId('e241b8bc-1ef1-4a64-884d-303e52b80004'), startsOn: today }
    const habits = [habit, rated, harmful, later]
    const marks = setHabitMark(harmful, setHabitMark(rated, [], date, 1, today), date, 1, today)
    const updated = setHabitMark(harmful, marks, date, 10, today)
    expect(updated).toHaveLength(2)
    expect(getHabitDisciplineInput(getHabitsForDate(habits, [...marks, ...updated], date, today)))
      .toEqual({ planned: 2, done: 1, harmful: 1 })
    expect(getHabitsForDate(habits, updated, date, today).map(day => day.status))
      .toEqual(['missed', 'done', 'harmful'])
    const period = getHabitsForPeriod(habits, updated, '2024-02-28', '2024-03-02', today)
    expect(period.map(day => [day.date, day.discipline])).toEqual([
      ['2024-02-28', { planned: 2, done: 0, harmful: 0 }],
      [date, { planned: 2, done: 1, harmful: 1 }],
      [today, { planned: 3, done: 0, harmful: 0 }],
      ['2024-03-02', { planned: 3, done: 0, harmful: 0 }],
    ])
    expect(getHabitsForPeriod([], [], today, today, today)).toEqual([
      { date: today, habits: [], discipline: { planned: 0, done: 0, harmful: 0 } },
    ])
    expect(() => getHabitsForPeriod([], [], today, date, today)).toThrow(RangeError)
  })

  it('сохраняет существующую отметку при изменении расписания на сегодня', () => {
    const marks = setHabitMark(habit, [], today, true, today)
    const paused = setHabitSchedule(habit, {
      effectiveFrom: today,
      schedule: { kind: 'daily' },
      pauses: [{ from: today, until: '2024-03-02' }],
    }, today)
    const days = getHabitsForDate([paused], marks, today, today)
    expect(days).toHaveLength(1)
    expect(days[0]).toMatchObject({ status: 'unplanned', mark: { value: true } })
    expect(getHabitDisciplineInput(days)).toEqual({ planned: 0, done: 0, harmful: 0 })
    expect(() => setHabitMark(paused, marks, today, true, today)).toThrow(RangeError)
    expect(clearHabitMark(paused, marks, today, today)).toEqual([])
  })

  it('не учитывает снятую галочку вредной привычки', () => {
    const checkbox = { ...harmful, markType: 'check' } as const
    const checked = setHabitMark(checkbox, [], today, true, today)
    const unchecked = setHabitMark(checkbox, checked, today, false, today)
    expect(getHabitDisciplineInput(getHabitsForDate([checkbox], unchecked, today, today)))
      .toEqual({ planned: 0, done: 0, harmful: 0 })
  })

  it('учитывает вредную привычку вне расписания и на паузе по одному разу за день', () => {
    const offSchedule = '2024-02-28'
    const paused = '2024-02-29'
    const weekly = setHabitSchedule(harmful, {
      effectiveFrom: offSchedule,
      schedule: { kind: 'weekly', weekdays: [4] },
      pauses: [{ from: paused, until: today }],
    }, offSchedule)

    const first = setHabitMark(weekly, [], offSchedule, 1, today)
    const repeated = setHabitMark(weekly, first, offSchedule, 10, today)
    const marks = setHabitMark(weekly, repeated, paused, 1, today)
    expect(repeated).toHaveLength(1)
    expect(getHabitDay(weekly, marks, offSchedule, today))
      .toMatchObject({ scheduled: false, status: 'harmful', mark: { value: 10 } })
    expect(getHabitDay(weekly, marks, paused, today))
      .toMatchObject({ scheduled: false, status: 'harmful' })
    const period = getHabitsForPeriod([weekly], [...first, ...marks], offSchedule, paused, today)
    expect(period.map(day => day.discipline)).toEqual([
      { planned: 0, done: 0, harmful: 1 },
      { planned: 0, done: 0, harmful: 1 },
    ])
    const cleared = clearHabitMark(weekly, marks, paused, today)
    expect(getHabitDisciplineInput(getHabitsForDate([weekly], cleared, paused, today)))
      .toEqual({ planned: 0, done: 0, harmful: 0 })
  })

  it('разрешает вредную отметку в день начала и до архива, исключая будущие даты', () => {
    const beforeStart = '2024-02-27'
    const startsOn = '2024-02-28'
    const beforeArchive = '2024-02-29'
    const afterArchive = '2024-03-02'
    const archived = { ...harmful, startsOn, archivedOn: today, scheduleVersions: [] }
    const start = setHabitMark(archived, [], startsOn, 1, today)
    expect(setHabitMark(archived, start, beforeArchive, 1, today)).toHaveLength(2)
    for (const date of [beforeStart, today, afterArchive]) {
      expect(() => setHabitMark(archived, [], date, 1, afterArchive)).toThrow(RangeError)
    }
    expect(() => setHabitMark(harmful, [], afterArchive, 1, today)).toThrow(RangeError)
    for (const [item, date] of [[archived, beforeStart], [archived, today], [harmful, afterArchive]] as const) {
      const day = getHabitDay(item, [{ habitId: item.id, date, value: 1 }], date, today)
      expect(getHabitDisciplineInput([day])).toEqual({ planned: 0, done: 0, harmful: 0 })
    }
  })
})

it('ищет следующую дату с учётом интервала, паузы, смены версии и окончания привычки', () => {
  const transitioning:Habit = {
    ...habit, startsOn:'2026-12-01', archivedOn:'2026-12-16',
    scheduleVersions:[
      {effectiveFrom:'2026-12-01',schedule:{kind:'interval',every:3},
        pauses:[{from:'2026-12-07',until:'2026-12-11'}]},
      {effectiveFrom:'2026-12-12',schedule:{kind:'weekly',weekdays:[1,3]}},
    ],
  }
  expect(getNextHabitDate(transitioning,'2026-12-01')).toBe('2026-12-04')
  expect(getNextHabitDate(transitioning,'2026-12-04')).toBe('2026-12-14')
  expect(getNextHabitDate(transitioning,'2026-12-14')).toBeNull()
})
