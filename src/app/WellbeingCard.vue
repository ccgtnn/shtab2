<script setup lang="ts">
import {computed} from 'vue'
import {wellbeing,score,wellbeingPeriod} from '../modules/wellbeing'
import UiIcon from '../shared/ui/UiIcon.vue'
import {selected} from './demo'
import {entries} from './history'
import {heat,points} from './sleep-view'
import {useEvening,dayStatus} from './wellbeing-view'
defineProps<{summary?:boolean}>()
const ready=useEvening()
const row=computed(()=>wellbeing.on(entries.value,selected.value))
const rating=computed(()=>score(row.value))
const week=computed(()=>wellbeingPeriod(entries.value,selected.value,7))
const dates=computed(()=>new Set(entries.value.map(r=>r.date)))
</script>
<template>
  <section :class="{compact:summary}">
    <RouterLink to="/body/wellbeing" aria-label="Самочувствие за день">
      <div v-if="!summary" class="heading">
        <span class="icon" style="--tone:#ff729d"><UiIcon name="heart"/></span>
        <div>Самочувствие<span>{{dayStatus(row,ready)}}</span></div>
        <b>{{rating===null&&!ready?'В 19:00':points(rating)+' / 10'}}</b>
      </div>
      <template v-else>
        <b>Самочувствие</b>
        <strong>{{rating===null?'Нет оценок':points(rating)+' / 10'}}</strong>
        <span>{{dayStatus(row,ready)}}</span>
      </template>
      <div class="strip">
        <i v-for="d in week.days" :key="d.date" :style="{background:heat(d.score,dates.has(d.date))}">{{d.score===null&&dates.has(d.date)?'·':points(d.score)}}</i>
        <span v-if="!summary">Ср. {{points(week.average)}} / 10</span>
      </div>
      <div class="go" v-if="summary">{{!ready?'Записать':row?'Изменить':'Оценить'}}</div>
    </RouterLink>
  </section>
</template>
<style scoped>
a{display:grid;gap:9px;font-size:14px;font-weight:600}
.heading,.strip{display:flex;align-items:center;gap:10px}
.heading div{flex:1}
span:not(.icon),.heading b{display:block;color:var(--soft);font-size:12px;font-weight:500}
.heading b{white-space:nowrap}
.strip{gap:4px;justify-content:center}
i{font:500 10px/22px system-ui;text-align:center;min-width:0;flex:1;max-width:28px;border-radius:5px}
i:last-of-type{outline:1px solid #c6cfdf;outline-offset:-1px}
.strip span{padding-left:8px;white-space:nowrap}
.compact a{height:100%;gap:7px}
.compact b,.go{color:var(--mint);font-size:13px}
.go{display:grid;place-items:center;border-radius:12px;background:#19312e;margin-top:auto;min-height:44px}
</style>
