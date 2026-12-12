<script setup lang="ts">
import {computed,ref} from 'vue'
import {wellbeingPeriod} from '../modules/wellbeing'
import {entries} from './history'
import { selected } from './calendar'
import { heat } from './body-summary'
import { label, points } from '../shared/format'
import {indicators} from './wellbeing-entry'

const range=ref<7|14|30>(7)
const stats=computed(()=>wellbeingPeriod(entries.value,selected.value,range.value))
const recorded=computed(()=>new Set(entries.value.map(row=>row.date)))
const first=computed(()=>stats.value.days[0]!.date)
const offset=computed(()=>(new Date(first.value+'T00:00Z').getUTCDay()+6)%7)
defineEmits<{choose:[date:string]}>()
</script>
<template>
  <section id="well-stats">
    <div class="row"><h2>Средние</h2>
      <button v-for="n in ([7,14,30] as const)" :key="n" :aria-pressed="range===n" @click="range=n">{{n}} дней</button>
    </div>
    <div class="row total">Оценка дня <b>{{points(stats.average)}} / 10</b></div>
    <div class="averages"><div v-for="i in indicators" :key="i.key" class="indicator">{{i.name}}<b>{{points(stats[i.key])}}</b></div></div>
  </section>
  <section>
    <div class="row"><h2>Динамика</h2><b>{{Math.round(stats.coverage*range)}} из {{range}} дней</b></div>
    <p>{{label(first)}} – {{label(selected)}}</p>
    <div class="well-grid">
      <span v-for="day in ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']" :key="day">{{day}}</span>
      <i v-for="n in offset" :key="n"/>
      <button v-for="d in stats.days" :key="d.date" :aria-current="d.date===selected?'date':undefined"
        :aria-label="d.date+' · '+(d.score!==null?points(d.score)+' из 10':recorded.has(d.date)?'наблюдения':'нет записи')"
        :style="{background:heat(d.score,recorded.has(d.date))}" @click="$emit('choose',d.date)">
        {{Number(d.date.slice(-2))}}
        <strong>{{d.score!==null?points(d.score):recorded.has(d.date)?'·':'—'}}</strong>
      </button>
    </div>
    <p>· Только наблюдения　 — Нет записи</p>
  </section>
</template>
<style scoped>
section{scroll-margin-top:168px}
.row{display:flex;align-items:center;justify-content:space-between;gap:5px;font-size:14px}
h2{flex:1;margin:0;font-size:clamp(14px,4.5vw,18px)}
b{color:var(--mint)}.total{margin:14px 0 10px;font-size:17px}
.averages{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:16px}.indicator{display:flex;justify-content:space-between;gap:3px;font-size:12px;padding:6px 0;color:var(--soft);border-top:1px solid var(--edge)}
.indicator b{color:inherit}
button{min-width:0;font-size:clamp(10px,3vw,12px);background:#222634;color:inherit;border-radius:10px;padding:0 2px}
.row button{width:21%}
button[aria-pressed=true],button[aria-current]{outline:1px solid var(--mint);outline-offset:-1px}
.well-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;text-align:center}
span,p{font-size:12px;color:var(--soft);margin:5px 0}
.well-grid button{font-weight:400;color:#d5dbeb}
strong{display:block;color:white;font-size:13px}
@media(max-width:365px){.averages{grid-template-columns:1fr}}
</style>
