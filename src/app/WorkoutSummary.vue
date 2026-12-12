<script setup lang="ts">
import {computed} from 'vue'
import { selected } from './calendar'
import {exercises} from './history'
import {kinds,names,weekToDate} from './home-view'
import {strip} from './strength-view'
const days=computed(()=>strip(exercises.value,selected.value))
const totals=computed(()=>kinds.map(kind=>({kind,reps:weekToDate(exercises.value,kind,selected.value)})))
</script>
<template>
  <section class="summary-card workout-card">
    <RouterLink to="/body/workouts">
      <b>Тренировки</b>
      <span>Силовые</span>
      <div class="strength-days" aria-label="Силовые за 7 дней">
        <span v-for="day in days" :key="day.date" :class="{done:day.done}" :data-date="day.date"
          :aria-label="day.date+(day.done?' · Тренировка':' · Нет записи')">{{day.done?'✓':'–'}}</span>
      </div>
      <span>За неделю</span>
      <div class="counts" :class="{stacked:totals.some(t=>(t.reps??0)>99999)}">
        <div v-for="t in totals" :key="t.kind">
          <strong>{{t.reps??'—'}}</strong>{{names[t.kind]}}
        </div>
      </div>
    </RouterLink>
  </section>
</template>
<style scoped>
.strength-days{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:var(--cell-gap);margin:7px 0 auto}
.strength-days span{background:#232835;text-align:center;line-height:19px;border-radius:5px;font-size:10px}
.strength-days .done{background:#7364b1;color:white}
.strength-days span:last-child{outline:1px solid #c6cfdf;outline-offset:-1px}
.counts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;font-size:clamp(9px,2.6vw,11px)}
strong{display:block;font-variant-numeric:tabular-nums;margin-bottom:3px}
.counts.stacked{grid-template-columns:1fr}
@media(max-width:360px){.counts{grid-template-columns:1fr}.counts div{display:flex;align-items:center;gap:4px;flex-wrap:wrap}}
</style>
