import { getHabitDay, type Habit, type HabitDay, type HabitMark, type LocalDate } from '../modules/habits'
import { shift } from '../shared/calendar'

export function habitWeekStart(date:LocalDate) {
  const weekday = new Date(date+'T12:00:00').getDay() || 7
  return shift(date,1-weekday)
}

export function getHabitStats(habit:Habit, marks:readonly HabitMark[], today:LocalDate) {
  const week = habitWeekStart(today)
  const from = shift(week,-77)
  const relevantMarks = new Map(marks
    .filter(mark=>mark.habitId===habit.id && mark.date>=from && mark.date<=today &&
      mark.date>=habit.startsOn && (!habit.archivedOn || mark.date<habit.archivedOn))
    .map(mark=>[mark.date,mark]))
  const days = Array.from({length:84},(_,index)=>{
    const date = shift(from,index)
    const mark = relevantMarks.get(date)
    return getHabitDay(habit,mark?[mark]:[],date,today)
  })
  const recordedSince = (start:LocalDate) => days.filter(day=>day.date>=start && day.mark!==null).length
  return {
    days,
    today:days.find(day=>day.date===today)!,
    recorded7:recordedSince(shift(today,-6)),
    recorded30:recordedSince(shift(today,-29)),
  }
}

export function canEditHabitStatDay(day:HabitDay,today:LocalDate) {
  const {habit,date,scheduled} = day
  return date>=habitWeekStart(today) && date<=today && date>=habit.startsOn &&
    (!habit.archivedOn || date<habit.archivedOn) && (scheduled || habit.direction==='harmful')
}

export function habitDayLabel(day:HabitDay, summary=false) {
  if (day.relation==='future') return 'Будущий день'
  if (typeof day.mark?.value==='number') return `${day.habit.direction==='harmful' ? 'Вредная отметка ·' : 'Оценка'} ${day.mark.value} / 10`
  if (day.mark?.value===true) return day.habit.direction==='harmful' ? 'Вредная отметка' : 'Выполнено'
  if (day.mark?.value===false || (!summary && day.status==='missed')) return 'Пропуск'
  if (!summary && day.status==='unplanned') return 'Вне плана'
  return 'Нет отметки'
}
