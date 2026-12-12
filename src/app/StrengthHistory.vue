<script setup lang="ts">
import {computed,ref,onMounted} from 'vue'
import {history,summary,sessionVolume,type Session} from '../modules/workouts'
import {exercises} from './history'
import { selected } from './calendar'
import { label } from '../shared/format'
import {kg,start,result} from './strength-view'
import StrengthStats from './StrengthStats.vue'

const props=defineProps<{date:string}>()
onMounted(()=>selected.value=props.date)
const sessions=computed(()=>history(exercises.value,start,props.date))
const totals=computed(()=>summary(exercises.value,start,props.date))
const limit=ref(12)
const exercise=ref('')
const options=computed(()=>{
  const map=new Map<string,string>()
  for(const session of sessions.value)for(const row of session.exercises)
    if(!map.has(row.exerciseId))map.set(row.exerciseId,row.name)
  return map
})
const chosen=computed(()=>options.value.has(exercise.value)?exercise.value:options.value.keys().next().value)
function volume(session:Session){
  const grams=sessionVolume(session)
  return grams===null?'Без веса':kg(grams)+' кг'
}
function show(id:string){
  exercise.value=id
  window.scrollTo(0,0)
}
</script>
<template>
  <div class="archive">
    <RouterLink to="/body/workouts">‹ &nbsp;Тренировки</RouterLink>
    <h1>Силовые тренировки</h1>
    <p>По {{label(date,{day:'numeric',month:'long',year:'numeric'})}} включительно</p>
    <div class="actions">
      <button :aria-pressed="!exercise" @click="exercise=''">История</button>
      <button :aria-pressed="!!exercise" :disabled="!chosen" @click="show(chosen!)">Статистика</button>
    </div>
    <div v-if="!sessions.length">
      <p>До выбранной даты тренировок нет.</p>
      <RouterLink :to="'/body/workouts/session/'+date">Записать тренировку</RouterLink>
    </div>
    <template v-else-if="!exercise">
      <section class="stats">
        <div><b>{{totals.workouts}}</b>Тренировок</div>
        <div><b>{{totals.sets}}</b>Подходов</div>
        <div><b>{{totals.records}}</b>Рекордов</div>
      </section>
      <section v-for="session in sessions.slice(0,limit)" :key="session.id">
        <div class="line">
          <h2>{{label(session.date,{day:'numeric',month:'long',year:'numeric'})}}</h2>
          <RouterLink :to="'/body/workouts/session/'+session.date">Изменить</RouterLink>
        </div>
        <p>Объём · {{volume(session)}}</p>
        <button v-for="e in session.exercises" :key="e.exerciseId" class="item" @click="show(e.exerciseId)">
          {{e.name}}<span>{{result(e)}}</span>
        </button>
      </section>
      <button v-if="sessions.length>limit" @click="limit+=12">Ещё тренировки</button>
    </template>
    <template v-else-if="chosen">
      <select v-model="exercise" aria-label="Упражнение">
        <option v-for="[key,name] in options" :key="key" :value="key">{{name}}</option>
      </select>
      <StrengthStats :key="chosen" :exercise="chosen" :date="date"/>
    </template>
  </div>
</template>
<style scoped>
.archive{padding-top:calc(12px + env(safe-area-inset-top,0px));min-width:0}
a{display:inline-flex;min-height:44px;align-items:center;color:var(--mint);font-size:14px}
h1{font-size:clamp(23px,7vw,30px);margin:9px 0 4px}
h2{font-size:16px}
.actions,section{margin:12px 0}
.stats{display:grid;grid-template-columns:repeat(3,1fr);text-align:center;padding:12px 6px;color:var(--soft);font-size:12px}
b{display:block;font-size:22px;color:var(--mint)}
button:not([aria-pressed=true]),select{background:#202532;color:inherit}
.item{margin-top:9px;width:100%;text-align:left;padding:9px 12px;overflow-wrap:anywhere}
span{display:block;color:var(--soft);font-size:12px;margin-top:4px}
select{width:100%;min-height:48px;padding:0 12px;border:1px solid var(--edge);border-radius:12px;font-size:16px}
</style>
