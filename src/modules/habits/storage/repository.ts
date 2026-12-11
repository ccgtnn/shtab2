import type { localStore } from '../../../shared/storage/local'
import { toCalendarDay } from '../domain/date'
import { isHabitActiveOn, replaceHabit } from '../domain/habit'
import { clearHabitMark, setHabitMark } from '../domain/marks'
import type { Habit, HabitId, HabitScheduleVersion, LocalDate } from '../domain/model'
import { setHabitSchedule } from '../domain/schedule'
import { habitMetadataPatch, type HabitData } from './schema'

interface Write {
  version: number
  mutation: string
}

type Metadata = Partial<Pick<Habit, 'name' | 'color' | 'iconId'>>
type Snapshot = { habitData: HabitData }

function getHabit(data: HabitData, id: HabitId): Habit {
  const habit = data.habits.find(item => item.id === id)
  if (!habit) throw new RangeError('Привычка не найдена')
  return habit
}

function assertNewHabit(data: HabitData, habit: Habit): void {
  if (data.habits.some(item => item.id === habit.id) || habit.archivedOn !== null) {
    throw new RangeError('Нужна активная привычка с новым UUID')
  }
}

export function habitRepository<T extends Snapshot>(
  store: Pick<ReturnType<typeof localStore<T>>, 'update'> & {
    read(): Promise<{ version: number; data: T } | undefined>
  }, empty: () => T,
) {
  async function read() {
    const current = await store.read()
    return { version: current?.version ?? 0, ...(current?.data ?? empty()).habitData }
  }

  function update(transform: (data: HabitData) => HabitData, { version, mutation }: Write) {
    return store.update(raw => {
      const data = raw ?? empty()
      return { ...data, habitData: transform(data.habitData) }
    }, version, mutation)
  }

  function editHabit(id: HabitId, transform: (habit: Habit) => Habit, write: Write) {
    return update(data => {
      const changed = transform(getHabit(data, id))
      return { ...data, habits: data.habits.map(habit => habit.id === id ? changed : habit) }
    }, write)
  }

  return {
    read,
    create(habit: Habit, write: Write) {
      return update(data => {
        assertNewHabit(data, habit)
        return { ...data, habits: [...data.habits, habit] }
      }, write)
    },
    edit(id: HabitId, patch: Metadata, write: Write, schedule?: { version: HabitScheduleVersion; today: LocalDate }) {
      return editHabit(id, habit => {
        const next = { ...habit, ...habitMetadataPatch.parse(patch) }
        return schedule ? setHabitSchedule(next, schedule.version, schedule.today) : next
      }, write)
    },
    schedule(id: HabitId, version: HabitScheduleVersion, today: LocalDate, write: Write) {
      return editHabit(id, habit => setHabitSchedule(habit, version, today), write)
    },
    archive(id: HabitId, date: LocalDate, today: LocalDate, write: Write) {
      return editHabit(id, habit => {
        if (toCalendarDay(date) < toCalendarDay(today) || !isHabitActiveOn(habit, date)) {
          throw new RangeError('Дата архивирования привычки недопустима')
        }
        return { ...habit, archivedOn: date }
      }, write)
    },
    setMark(id: HabitId, date: LocalDate, value: boolean | number, today: LocalDate, write: Write) {
      return update(data => ({
        ...data, marks: setHabitMark(getHabit(data, id), data.marks, date, value, today),
      }), write)
    },
    clearMark(id: HabitId, date: LocalDate, today: LocalDate, write: Write) {
      return update(data => ({
        ...data, marks: clearHabitMark(getHabit(data, id), data.marks, date, today),
      }), write)
    },
    replace(id: HabitId, next: Habit, today: LocalDate, write: Write) {
      return update(data => {
        assertNewHabit(data, next)
        const { archived, replacement } = replaceHabit(getHabit(data, id), next, today)
        return { ...data, habits: [...data.habits.map(habit => habit.id === id ? archived : habit), replacement] }
      }, write)
    },
  }
}
