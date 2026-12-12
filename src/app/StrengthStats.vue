<script setup lang="ts">
import {computed,ref} from 'vue'
import {progress} from '../modules/workouts'
import {exercises} from './history'
import {kg,start} from './strength-view'
import {toCalendarDay} from '../shared/calendar'
import { label } from '../shared/format'

const props=defineProps<{exercise:string,date:string}>()
const data=computed(()=>progress(exercises.value,props.exercise,start,props.date))
const unit=computed(()=>data.value.points[0]?.unit)
const limit=ref(10)
function value(n:number){return unit.value==='grams'?kg(n)+' кг':n+' повт.'}
function stamp(date:string){return label(date,{day:'numeric',month:'short',year:'numeric'})}
const graph=computed(()=>{
  const rows=data.value.points
  if(!rows.length)return
  const min=rows.reduce((a,b)=>Math.min(a,b.value),Infinity)
  const max=data.value.best!.value
  const first=toCalendarDay(rows[0]!.date)
  const span=toCalendarDay(rows.at(-1)!.date)-first
  const points=rows.map(r=>({
    x:span?12+276*(toCalendarDay(r.date)-first)/span:150,
    y:min===max?70:120-100*(r.value-min)/(max-min),...r,
  }))
  return {points,line:points.map(p=>p.x+','+p.y).join(' '),min,max}
})
</script>
<template>
  <section v-if="data.best&&graph">
    <p>Личный максимум · {{stamp(data.best.date)}}</p>
    <strong>{{value(data.best.value)}}</strong>
    <h2>{{unit==='grams'?'Рабочий вес':'Максимум повторений в подходе'}}</h2>
    <p>{{value(graph.min)}} — {{value(graph.max)}}</p>
    <svg viewBox="0 0 300 140" role="img" aria-label="Динамика упражнения">
      <path d="M10 20H290M10 70H290M10 120H290" stroke="#303947"/>
      <polyline :points="graph.line" fill="none" stroke="var(--mint)" stroke-width="2"/>
      <circle v-for="p in graph.points" :key="p.date" :cx="p.x" :cy="p.y" :r="p.isRecord?5:3" :fill="p.isRecord?'var(--gold)':'var(--mint)'"/>
    </svg>
    <div class="range">
      <p>{{stamp(graph.points[0]!.date)}}</p>
      <p v-if="graph.points.length>1">{{stamp(graph.points.at(-1)!.date)}}</p>
    </div>
    <p class="record">● Новый рекорд</p>
    <RouterLink v-for="p in data.points.slice(-limit).reverse()" :key="p.date" :to="'/body/workouts/session/'+p.date">
      <div>{{stamp(p.date)}}<p>{{p.volumeGrams===null?p.reps+' повт.':'Объём · '+kg(p.volumeGrams)+' кг'}}</p></div>
      <b :class="{record:p.isRecord}">{{p.isRecord?'★ ':''}}{{value(p.value)}} ›</b>
    </RouterLink>
    <button v-if="data.points.length>limit" class="green" @click="limit+=10">Показать ещё</button>
  </section>
</template>
<style scoped>
section{margin-top:12px}
strong{color:var(--mint)}
h2{font-size:15px;margin:12px 0 0}
svg{width:100%;background:var(--bg);border-radius:13px;display:block;margin:8px 0}
.range,a{display:flex;justify-content:space-between;align-items:center;gap:6px}
.record{color:var(--gold)}
a{font-size:14px;padding:11px 0;border-top:1px solid var(--edge);margin-top:9px}
b{text-align:right}
</style>
