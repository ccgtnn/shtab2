<script setup lang="ts">
import {computed} from 'vue'
import {useRoute,useRouter} from 'vue-router'
import {fromCalendarDay,toCalendarDay} from '../shared/calendar'
import {label} from '../shared/format'
import {trainingDates} from '../modules/workouts'
import {exercises} from './history'
import {today} from './calendar'
import UiIcon from '../shared/ui/UiIcon.vue'

const props=defineProps<{date:string}>()
const route=useRoute(),router=useRouter()
const min=toCalendarDay('0001-01-01') // понедельник
const number=computed(()=>toCalendarDay(props.date))
const monday=computed(()=>number.value-(number.value-min)%7)
const days=computed(()=>{
  const dates=new Set(trainingDates(exercises.value,fromCalendarDay(monday.value),
    fromCalendarDay(Math.min(monday.value+6,toCalendarDay(today.value)))))
  return ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map((name,i)=>{
    const date=fromCalendarDay(monday.value+i)
    return {name,date,done:dates.has(date)}
  })
})
function choose(date:string){
  if(date!==props.date && date<=today.value && date.length===10 && date>='0001-01-01')
    void router.push({name:'session',params:{date},query:route.query})
}
function pick(input:HTMLInputElement){
  if(input.validity.valid)choose(input.value)
  input.value=props.date
}
</script>
<template>
  <div class="strength-week">
    <div class="controls">
      <button aria-label="Предыдущая неделя" :disabled="monday===min" @click="choose(fromCalendarDay(number-7))"><UiIcon name="left"/></button>
      <label>{{label(date,{day:'numeric',month:'long',year:'numeric'})}}
        <input type="date" aria-label="Дата тренировки" :value="date" min="0001-01-01" :max="today" @change="pick($event.target as HTMLInputElement)">
      </label>
      <button aria-label="Следующая неделя" :disabled="monday+7>toCalendarDay(today)" @click="choose(fromCalendarDay(Math.min(number+7,toCalendarDay(today))))"><UiIcon name="right"/></button>
      <button class="now" :disabled="date===today" @click="choose(today)">Сегодня</button>
    </div>
    <div class="days">
      <button v-for="d in days" :key="d.date" class="day" :class="{done:d.done}"
        :disabled="d.date>today" :aria-current="d.date===date?'date':undefined"
        :aria-label="d.date+(d.done?' · Тренировка':' · Нет тренировки')" @click="choose(d.date)">
        {{d.name}}<b>{{Number(d.date.slice(-2))}}</b>
      </button>
    </div>
  </div>
</template>
<style scoped>
.controls,.days{display:flex;align-items:center;gap:4px}
.controls button,label{display:grid;place-items:center;position:relative;background:none;padding:0;color:var(--mint);font-size:13px}
label{flex:1;color:var(--soft);min-height:44px;text-align:center}
input{position:absolute;inset:0;width:100%;height:100%;opacity:0}
input::-webkit-calendar-picker-indicator{position:absolute;inset:0;width:100%;height:100%;margin:0;padding:0}
label:focus-within{outline:1px solid var(--mint)}
.now{padding-inline:4px}
.days{margin:4px 0 14px}
.day{flex:1;min-width:0;display:grid;gap:3px;background:#202532;color:var(--soft);font-size:11px;padding:6px 0;border:1px solid transparent}
b{font-size:15px;color:#f4f5fa}
.done{background:#28564d;color:var(--mint)}
.day[aria-current]{border-color:var(--mint);box-shadow:inset 0 0 0 1px var(--mint)}
</style>
