<script setup lang="ts">
import {ocdWeek,averageText} from './ocd-view'
import {practiceWeek} from './meditation-view'
import {getMedicineTotals} from '../modules/medicine'
import {medicineData} from './history'
import {weeklyWorkouts} from './workout-summary'
import {computed} from 'vue'
import {getDayProgress} from '../modules/tasks'
import {getHabitsForPeriod} from '../modules/habits'
import { duration, money } from '../shared/format'
import { selected, today, week } from './calendar'
import { totals } from './legacy-days'
import {sleepPeriod} from '../modules/sleep'
import {exercises,nights,activeTasks,disciplineForDisplay,habitsForDisplay,timers} from './history'
import {points} from './habits-display'
import {clock,formatTime,usePlanClock} from './timer-view'
import {weeklyTime} from './activity-week'

// The summary and the day plan are mutually exclusive views of the same clock.
usePlanClock()
const sport=computed(()=>weeklyWorkouts(exercises.value,selected.value))
const meanSleep=computed(()=>sleepPeriod(nights.value,selected.value,7).minutes)
const from=computed(()=>week.value[0]!)
const meds=computed(()=>getMedicineTotals(medicineData.value,from.value,selected.value,today.value))
const time=computed(()=>weeklyTime(timers.value,from.value,selected.value))
const worked=computed(()=>time.value(clock.value))
const completed=computed(()=>{
  const rows=week.value.map(key=>getDayProgress(activeTasks.value,key))
  return rows.some(d=>d.planned) ? rows.reduce((sum,d)=>sum+d.completed,0) : null
})
const marks=computed(()=>{
  const {habits,marks}=habitsForDisplay.value
  const days=getHabitsForPeriod(habits,marks,from.value,selected.value,today.value)
  const entries=days.flatMap(d=>d.habits)
  return entries.some(h=>h.scheduled || h.mark) ? entries.filter(h=>h.mark!==null).length : null
})
const change=computed(()=>{
  const days=disciplineForDisplay.value.history(from.value,selected.value)
  const last=days.at(-1)
  return last ? last.index-days[0]!.previous : null
})
</script>

<template>
  <div class="summary">
    <p>{{ from.split('-').reverse().join('.') }} — {{ selected.split('-').reverse().join('.') }}</p>
    <div class="line">Средний сон<b>{{ meanSleep===null?'—':duration(meanSleep) }}</b></div>
    <div class="line">Выполнено дел<b>{{ completed ?? '—' }}</b></div>
    <div class="line">Затрачено времени<b>{{ worked===null?'—':formatTime(worked) }}</b></div>
    <div class="line">Отметки привычек<b>{{ marks ?? '—' }}</b></div>
    <div class="line">Изменение дисциплины<b>{{ points(change) }}</b></div>
    <div class="line">Медитация<b>{{ practiceWeek.minutes }} мин</b></div>
    <div class="line">ОКР · среднее<b>{{averageText(ocdWeek.average)}}</b></div>
    <div class="line">Силовые тренировки<b>{{ sport.workouts || "—" }}</b></div>
    <div class="line">Отжимания<b>{{ sport.pushups ?? "—" }}</b></div>
    <div class="line">Приседания<b>{{ sport.squats ?? "—" }}</b></div>
    <div class="line">Личные рекорды<b>{{ sport.workouts ? sport.records : "—" }}</b></div>
    <div class="line">Приёмы лекарств<b>{{meds.planned?meds.taken+" из "+meds.planned:"—"}}</b></div>
    <div class="line">Траты<b>{{ money(totals.cost) }}</b></div>
  </div>
</template>

<style scoped>
p{margin:0 0 10px}
.line{min-height:42px;margin:0;font-size:14px;border-top:1px solid var(--edge)}
b{text-align:right;font-variant-numeric:tabular-nums;max-width:50%}
</style>
