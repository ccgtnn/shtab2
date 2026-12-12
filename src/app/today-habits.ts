import {computed} from 'vue'
import {getHabitDay,getHabitDisciplineInput} from '../modules/habits'
import {selected,today} from './demo'
import {habitsForDisplay} from './history'
import {dateWindow} from './habits-display'

export const habitOverview = computed(()=>{
  const {habits,marks}=habitsForDisplay.value
  const dates=dateWindow(selected.value,7)
  const cards=habits.filter(h=>h.startsOn<=selected.value && (!h.archivedOn || h.archivedOn>selected.value))
    .map(habit=>{
      const entries=marks.filter(m=>m.habitId===habit.id && m.date>=dates[0]! && m.date<=selected.value)
      const days=dates.map(date=>getHabitDay(habit,entries,date,today.value))
      return {habit,days,current:days[6]!}
    })
  const {done,planned}=getHabitDisciplineInput(cards.map(c=>c.current))
  return {
    cards,
    done,
    total:planned,
    recorded:marks.filter(m=>m.date>=dates[0]! && m.date<=selected.value).length,
  }
})
