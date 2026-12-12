<script setup lang="ts">
import {lazy} from './chunks'
import StrengthCard from './StrengthCard.vue'
import {computed,ref,watch} from 'vue'
import type {HomeSet} from '../modules/workouts'
import UiIcon from '../shared/ui/UiIcon.vue'
import { selected, title, today } from './calendar'
import { shift } from '../shared/calendar'
import {busy,commitHome,exercises,local,planBaseline} from './history'
import {kinds,names,stats,type Kind} from './home-view'
import BodyTabs from './BodyTabs.vue'
const ExerciseChart=lazy(()=>import('./ExerciseChart.vue'))
const HomeEditor=lazy(()=>import('./HomeEditor.vue'))

const counts=ref({pushups:20,squats:20})
const cards=computed(()=>kinds.map(kind=>({kind,...stats(exercises.value,kind,selected.value)})))
const chart=ref<Kind>(),editor=ref<Kind>(),error=ref(''),pending=ref(false)
let lastTap='',lastTime=-Infinity
let retry:HomeSet|undefined
watch([local,selected],()=>{
  error.value=''
  retry=undefined
  chart.value=editor.value=undefined
})
function choose(date:string){
  if(!pending.value && date>='0001-01-01' && date<=today.value)selected.value=date
}
async function add(exercise:Kind){
  const date=selected.value,reps=counts.value[exercise]
  const key=exercise+date+reps
  if(pending.value||busy.value||date>today.value||(key===lastTap&&performance.now()-lastTime<350))return
  pending.value=true
  error.value=''
  try{
    if(!retry||retry.date!==date||retry.exercise!==exercise||retry.reps!==reps)
      retry={id:crypto.randomUUID(),date,reps,exercise}
    await commitHome('create',retry,planBaseline(),retry.id)
    retry=undefined
    lastTap=key
    lastTime=performance.now()
  }catch(e){error.value=(e as Error).message}
  finally{pending.value=false}
}
</script>
<template>
  <header>
    <div class="line">
      <label>{{title}}<input aria-label="Дата просмотра" type="date" :value="selected" min="0001-01-01" :max="today" :disabled="pending" @change="choose(($event.target as HTMLInputElement).value)"></label>
      <button aria-label="Предыдущий день" :disabled="selected==='0001-01-01'||pending" @click="choose(shift(selected,-1))"><UiIcon name="left"/></button>
      <button aria-label="Следующий день" :disabled="selected>=today||pending" @click="choose(shift(selected,1))"><UiIcon name="right"/></button>
    </div>
    <BodyTabs/>
  </header>
  <section class="workouts-page">
    <h2>Упражнения дома</h2>
    <article v-for="c in cards" :key="c.kind" :aria-label="names[c.kind]">
      <div class="line">
        <div><b>{{names[c.kind]}}</b><p>Неделя {{c.week??'—'}} · Месяц {{c.month??'—'}}</p></div>
        <button :aria-label="'График · '+names[c.kind]" @click="chart=c.kind"><UiIcon name="activity"/></button>
      </div>
      <div class="line totals">
        <button class="edit" :aria-label="'Подходы · '+names[c.kind]" @click="editor=c.kind">
          {{selected===today?'Сегодня':'За день'}} {{c.reps??'—'}} <UiIcon name="pencil"/>
        </button>
        <span>{{c.previous?'Макс. прошлой недели':'Ориентир'}} · {{c.target}}</span>
      </div>
      <div class="track"><div :style="{width:Math.min(100,(c.reps??0)*100/c.target)+'%'}"/></div>
      <p v-if="!c.previous" class="empty">За прошлую неделю нет записей</p>
      <div class="line add">
        <input v-model.number="counts[c.kind]" :aria-label="'Повторы · '+names[c.kind]" type="range" min="1" max="50" :style="{'--fill':(counts[c.kind]-1)/49*100+'%'}">
        <button :disabled="pending||busy||selected>today" @click="add(c.kind)">Добавить {{counts[c.kind]}}</button>
      </div>
    </article>
    <p v-if="error" role="alert">{{error}}</p>
  </section>
  <StrengthCard/>
  <ExerciseChart v-if="chart" :kind="chart" :date="selected" @close="chart=undefined"/>
  <HomeEditor v-if="editor" :kind="editor" :date="selected" @close="editor=undefined"/>
</template>
<style scoped>
header{padding-top:15px}
header label{position:relative;flex:1;display:flex;align-items:center;min-height:44px;color:var(--mint);font-weight:650}
header input{position:absolute;inset:0;width:100%;height:100%;opacity:0}
input::-webkit-calendar-picker-indicator{position:absolute;inset:0;width:100%;height:100%;cursor:pointer}
header button{background:var(--panel);color:var(--soft)}
section{padding:15px}
article+article{border-top:1px solid var(--edge);margin-top:11px;padding-top:11px}
article button{background:#19312e;color:var(--mint);font-size:12px}
b{font-size:16px}
p{font-size:12px}
.line .edit{font-size:14px;background:none;padding:0;text-align:left;flex-shrink:1}
.edit svg{width:16px;color:var(--soft)}
.totals{margin:4px 0 7px}
span,.empty{font-size:11px;color:var(--soft);text-align:right}
.empty{text-align:left;margin-top:8px}
.track,.track div{height:6px;background:#293341;border-radius:6px}
.track div{background:var(--mint)}
.add{margin-top:7px;gap:12px}
.add button{width:116px}
.add input{appearance:none;flex:1;min-width:0;width:0;margin:0 9px;height:44px;accent-color:var(--mint);background:linear-gradient(to right,var(--mint) var(--fill),#385550 var(--fill)) center/100% 4px no-repeat}
.add input::-webkit-slider-thumb{appearance:none;background:var(--mint);width:16px;height:16px;border-radius:50%}
</style>
