<script setup lang="ts">
import {lazy} from './chunks'
import OcdQuick from './OcdQuick.vue'
import MeditationQuick from './MeditationQuick.vue'
import {progress,legacy} from './medicine-view'
import MedicineStrip from './MedicineStrip.vue'
import WorkoutSummary from './WorkoutSummary.vue'
import {ref,watch} from 'vue'
import type {Weight} from '../modules/weight'
import UiIcon from '../shared/ui/UiIcon.vue'
import { selected, title, today } from './calendar'
import { shift } from '../shared/calendar'
import { label } from '../shared/format'
import {local} from './history'
import BodyTabs from './BodyTabs.vue'
import SleepEditor from './SleepEditor.vue'
import SleepSummary from './SleepSummary.vue'
import WellbeingCard from './WellbeingCard.vue'
import WeightSummary from './WeightSummary.vue'
import WeightUndo from './WeightUndo.vue'
const WeightEditor=lazy(()=>import('./WeightEditor.vue'))

const editor=ref<InstanceType<typeof SleepEditor>>()
const notice=ref<InstanceType<typeof WeightUndo>>()
const editing=ref<Weight|null|undefined>()
watch(local,()=>{editing.value=undefined})
function choose(date:string){
  if(date.length===10 && date>='0001-01-30' && date<=today.value)selected.value=date
}
</script>
<template>
  <div class="body-summary">
    <header>
      <div class="line">
        <label>{{title}}
          <input aria-label="Дата сводки" type="date" :value="selected" min="0001-01-30" :max="today" @change="choose(($event.target as HTMLInputElement).value)">
        </label>
        <button aria-label="Предыдущий день" @click="choose(shift(selected,-1))"><UiIcon name="left"/></button>
        <button aria-label="Следующий день" :disabled="selected>=today" @click="choose(shift(selected,1))"><UiIcon name="right"/></button>
      </div>
      <BodyTabs/>
    </header>
    <button v-if="selected>today" class="return" @click="selected=today">Будущий день · Вернуться к сегодняшнему</button>
    <template v-else>
      <div class="legend">
        <span>Динамика по дням</span>
        <button @click="selected=today">До {{label(selected,{day:'numeric',month:'short'})}}</button>
      </div>
      <div class="cards">
        <SleepSummary @edit="editor?.open(selected)"/>
        <WellbeingCard summary/>
        <WeightSummary summary @edit="editing=$event"/>
        <WorkoutSummary/>
        <section class="summary-card"><RouterLink to="/body/medicine"><b>Лекарства</b><strong>{{progress.planned?progress.taken+"/"+progress.planned:"—"}}</strong>{{progress.planned?"Принято за день":"Нет приёмов"}}<MedicineStrip/><span v-if="legacy">Отметка из старой версии</span><b>Расписание ›</b></RouterLink></section>
        <MeditationQuick summary/>
        <OcdQuick summary/>
      </div>
      <p>· Без оценки　— Нет записи</p>
      <SleepEditor ref="editor"/>
      <WeightUndo ref="notice"/>
      <WeightEditor @removed="notice?.removed($event)" v-if="editing!==undefined" :initial="editing" :day="selected" @close="editing=undefined" @saved="selected=$event"/>
    </template>
  </div>
</template>
<style scoped>
header{position:sticky;top:0;z-index:1;background:var(--bg);padding-top:16px}
.line{min-height:44px;gap:6px}
label{position:relative;display:flex;align-items:center;flex:1;min-height:44px;color:var(--mint);font-weight:650}
input{position:absolute;inset:0;opacity:0;width:100%;height:100%}
input::-webkit-calendar-picker-indicator{position:absolute;inset:0;width:100%;height:100%;cursor:pointer}
header button{background:var(--panel);color:var(--soft)}
.legend,p{font-size:12px;color:var(--soft);font-weight:400}
.legend{display:flex;align-items:center;justify-content:space-between}
.legend button{color:inherit;background:none;font:inherit;padding:0;min-height:38px}
.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.cards :deep(.summary-card){padding:12px;border-radius:16px;display:flex;flex-direction:column;gap:9px;min-height:174px;--cell-gap:2px}
.cards :deep(.summary-card>a){display:flex;flex-direction:column;gap:7px;flex:1;font-size:11px;color:var(--soft);font-weight:400}
.cards :deep(.strip){margin-top:auto}
.cards :deep(.summary-card>a b){font-size:13px;font-weight:600;color:var(--mint)}
.cards :deep(.summary-card>a strong){font-size:clamp(17px,5vw,20px);line-height:1.2;color:#f4f5fa}
.cards :deep(.summary-card>button){background:#19312e;color:var(--mint);font-size:12px}
.cards :deep(.ocd-card){grid-column:1/-1;min-height:0;--cell-font:12px;--cell-gap:5px}
.cards :deep(.ocd-card>a){display:grid;grid-template-columns:1fr auto;align-items:center}
.cards :deep(.ocd-strip){grid-column:1/-1}
.cards :deep(.ocd-strip span){min-height:30px;border-radius:7px}
.cards :deep(.ocd-card .average){grid-column:1/-1}
p{text-align:center}
.return{margin-top:16px}
@media(max-width:375px){
  .cards{gap:7px}
  .cards :deep(.summary-card){padding:8px;--cell-font:8px;--cell-gap:1px}
  .cards :deep(.summary-card>a){font-size:10px}
  .cards :deep(.summary-card>a b){font-size:12px}
}
</style>
