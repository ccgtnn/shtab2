<script setup lang="ts">
import {computed} from 'vue'
import {getDayPlan} from '../modules/tasks'
import {fromCalendarDay,toCalendarDay} from '../shared/calendar'
import {label,lengthText} from '../shared/format'
import UiIcon from '../shared/ui/UiIcon.vue'
import ActivityTabs from './ActivityTabs.vue'
import {activeTasks,timers} from './history'
import {selected,title,today} from './calendar'
import {clock,formatTime,keyOf,usePlanClock} from './timer-view'
import {weeklyTime} from './activity-week'

usePlanClock()
const min=toCalendarDay('0001-01-01')
const max=toCalendarDay('9999-12-31')
const start=computed(()=>{
  const day=toCalendarDay(selected.value)
  return day-(day-min)%7 // 0001-01-01 was a Monday
})
function move(by:number){
  selected.value=fromCalendarDay(Math.min(max,Math.max(min,toCalendarDay(selected.value)+by)))
}
const days=computed(()=>Array.from({length:Math.min(7,max-start.value+1)},(_,i)=>{
  const date=fromCalendarDay(start.value+i)
  const plan=getDayPlan(activeTasks.value,date)
  return {date,planned:plan.length,done:plan.filter(row=>row.completed),time:weeklyTime(timers.value,date,date)}
}))
const range=computed(()=>{
  const a=days.value[0]!.date,b=days.value.at(-1)!.date
  return (a.slice(0,7)===b.slice(0,7)?Number(a.slice(-2)):label(a))+'–'+label(b)
})
const names=computed(()=>new Map(activeTasks.value.tasks.map(t=>[t.id,t.title])))
const completed=computed(()=>days.value.slice().reverse().flatMap(d=>d.done))
const rhythm=computed(()=>days.value.map(d=>({date:d.date,ms:d.time(clock.value)??0})))
const peak=computed(()=>Math.max(1,...rhythm.value.map(d=>d.ms)))
const total=computed(()=>rhythm.value.reduce((sum,d)=>sum+d.ms,0))
function weekDuration(row:typeof completed.value[number]){
  return days.value.reduce((sum,d)=>sum+d.time(clock.value,row),0)
}
function time(ms:number){
  if(!ms)return '—'
  if(ms<60000)return formatTime(ms)
  return ms<3600000?Math.floor(ms/60000)+' мин':lengthText(Math.floor(ms/60000))
}
</script>

<template>
  <div class="history">
    <header>
      <div class="line">
        <label class="calendar">{{ title }}
          <input type="date" aria-label="Календарь" min="0001-01-01" max="9999-12-31" :value="selected"
            @change="selected=($event.target as HTMLInputElement).value || selected">
        </label>
        <button aria-label="Настройки" @click="$router.push('/settings')"><UiIcon name="settings"/></button>
      </div>
      <ActivityTabs/>
    </header>
    <section class="week">
      <div class="line">
        <button aria-label="Предыдущая неделя" :disabled="start<=min" @click="move(-7)"><UiIcon name="left"/></button>
        <h2>{{ range }}</h2>
        <strong>{{ rhythm.filter(d=>d.ms).length }} из {{ days.length }} дней</strong>
        <button aria-label="Следующая неделя" :disabled="start+7>max" @click="move(7)"><UiIcon name="right"/></button>
      </div>
      <div class="metrics">
        <div>Запланировано дел<b>{{ days.reduce((sum,d)=>sum+d.planned,0) }}</b></div>
        <div>В работе<b>{{ time(total) }}</b></div>
      </div>
    </section>
    <section>
      <h2>Ритм по дням</h2>
      <div class="chart">
        <button v-for="d in rhythm" :key="d.date" :aria-label="label(d.date)+' · '+time(d.ms)"
          @click="selected=d.date;$router.push('/activity')">
          <span :style="{height:Math.max(1,42*d.ms/peak)+'px'}"/>{{ label(d.date,{weekday:'short'}) }}
        </button>
      </div>
    </section>
    <section class="completed">
      <h2>Завершённые дела</h2>
      <p v-if="!completed.length">За неделю нет завершённых дел</p>
      <div v-for="row in completed" :key="keyOf(row)" class="line entry">
        <div>{{ names.get(row.taskId) }}<small>{{ row.date===today?'Сегодня':label(row.date) }}{{ row.main?' · главное дело':'' }}</small></div>
        <strong :class="{main:row.main}">{{ time(weekDuration(row)) }}</strong>
      </div>
    </section>
  </div>
</template>

<style scoped>
.history,header{display:grid;gap:13px;grid-template-columns:minmax(0,1fr)}
header{position:var(--header-position,sticky);top:0;z-index:2;background:var(--bg);padding-top:var(--header-top);gap:10px;margin-bottom:-1px}
.line{min-height:0;display:flex;align-items:center;justify-content:space-between;gap:5px}
button,.calendar{padding:0;background:none;display:grid;place-items:center}
header button{background:var(--panel)}
.calendar{font-size:15px;font-weight:700;color:var(--purple)}
section{padding:16px;font-size:12px;line-height:15px;color:var(--soft)}
.week{background:#29233e;border-color:#443761;padding-block:11px 15px}
.week .line{margin:-6px -11px 2px}
h2{margin:0;color:#f6f6fa;font-size:18px;line-height:22px}
.week strong{font-weight:600;font-size:12px;line-height:15px}
.week strong,.metrics div:last-child b,.main{color:var(--purple)}
.metrics{display:grid;grid-template-columns:1fr 1fr;gap:14px}
b{display:block;margin-top:4px;font-size:24px;line-height:30px;color:#f6f6fa}
.chart{display:grid;grid-template-columns:repeat(7,1fr);margin-top:11px;height:71px}
.chart button{align-content:end;gap:7px;min-width:0;color:inherit;font-size:9px;line-height:11px;text-transform:capitalize}
.chart span{width:26px;background:#616783;border-radius:6px}
.entry{margin-top:11px;font-size:14px;font-weight:600;line-height:18px;color:#f6f6fa;overflow-wrap:anywhere}
.entry+.entry{padding-top:11px;border-top:1px solid var(--edge)}
small,.entry strong{font-size:12px;line-height:15px}
small{display:block;color:var(--soft);margin-top:4px;font-weight:400}
.entry strong{flex:none;font-weight:600}
@media(max-width:360px){b{font-size:20px}.week h2{font-size:16px}}
</style>
