<script setup lang="ts">
import {lazy} from './chunks'
import OcdQuick from './OcdQuick.vue'
import MeditationQuick from './MeditationQuick.vue'
import {intakes,progress,legacy} from './medicine-view'
import MedicineStrip from './MedicineStrip.vue'
import WorkoutSummary from './WorkoutSummary.vue'
import {ref,watch} from 'vue'
import type {Weight} from '../modules/weight'
import { selected, today } from './calendar'
import { label } from '../shared/format'
import {local} from './history'
import BodyDayPicker from './BodyDayPicker.vue'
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
    <header class="body-header sticky">
      <BodyDayPicker label="Дата сводки" min="0001-01-30" :max="today" @choose="choose"/>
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
        <section class="summary-card">
          <RouterLink to="/body/medicine">
            <b>Лекарства</b>
            <template v-if="intakes.length===1">
              <strong>{{intakes[0]!.name}}</strong>
              <span>{{intakes[0]!.time}} · {{intakes[0]!.dosage}}</span>
            </template>
            <template v-else>
              <strong>{{progress.planned?progress.taken+"/"+progress.planned:"—"}}</strong>
              <span>{{progress.planned?"Принято за день":"Нет приёмов"}}</span>
            </template>
            <MedicineStrip/>
            <span v-if="legacy">Отметка из старой версии</span>
            <span class="schedule">Расписание ›</span>
          </RouterLink>
        </section>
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
.legend,p{font-size:12px;color:var(--soft);font-weight:400}
.legend{display:flex;align-items:center;justify-content:space-between}
.legend button{color:inherit;background:none;font:inherit;padding:0;min-height:38px}
.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.cards :deep(.summary-card){padding:12px;border-radius:16px;display:flex;flex-direction:column;gap:9px;min-height:174px;--cell-gap:2px;--cell-font:9px;--cell-height:18px}
.cards :deep(.summary-card>a){display:flex;flex-direction:column;gap:7px;flex:1;font-size:11px;line-height:14px;color:var(--soft);font-weight:400}
.cards :deep(:is(.strip,.med-strip,.practice-strip)){margin-top:auto}
.cards :deep(.strip i){font-family:Inter,sans-serif}
.cards :deep(:is(.med-strip,.practice-strip,.ocd-strip) span){aspect-ratio:auto;min-height:18px;border-radius:4px}
.cards :deep(.summary-card>a>b){line-height:16px}
.cards :deep(.summary-card>a>b+strong){line-height:24px}
.schedule{display:grid;place-items:center;min-height:44px;border-radius:12px;font-weight:600}
.cards :deep(.summary-card>a b){font-size:13px;font-weight:600;color:var(--mint)}
.cards :deep(.summary-card>a strong){font-size:clamp(17px,5vw,20px);line-height:1.2;color:#f4f5fa}
.schedule,.cards :deep(.summary-card>button){background:#19312e;color:var(--mint);font-size:12px}
.cards :deep(.ocd-card>a>span){display:flex;flex:1;flex-direction:column-reverse;justify-content:space-between;gap:7px}
.cards :deep(.ocd-strip){margin-top:0}
p{text-align:center}
.return{margin-top:16px}
@media(max-width:375px){
  .cards{gap:7px}
  .cards :deep(.summary-card){padding:8px;--cell-font:8px;--cell-gap:1px}
  .cards :deep(.summary-card>a){font-size:10px}
  .cards :deep(.summary-card>a b){font-size:12px}
}
</style>
