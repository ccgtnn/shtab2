<script setup lang="ts">
import {lazy} from './chunks'
import {computed,ref} from 'vue'
import UiIcon from '../shared/ui/UiIcon.vue'
import { selected } from './calendar'
import {entries} from './history'
import { points } from '../shared/format'
import {useEvening,dayStatus} from './wellbeing-view'
import {wellbeingSummary} from './body-summary'
import BodyStrip from './BodyStrip.vue'
const WellbeingEditor=lazy(()=>import('./WellbeingEditor.vue'))

defineProps<{summary?:boolean}>()
const ready=useEvening()
const data=computed(()=>wellbeingSummary(entries.value,selected.value))
const mode=ref<'notes'|'scores'|null>(null)
const status=computed(()=>data.value.row&&data.value.rating===null
  ? ready.value?'Только наблюдения':'Наблюдения · с 19:00'
  : dayStatus(data.value.row,ready.value))
</script>
<template>
  <section class="well-card" :class="{'summary-card':summary}">
    <RouterLink to="/body/wellbeing" aria-label="Самочувствие за день">
      <template v-if="summary">
        <b>Самочувствие</b>
        <strong>{{data.rating===null?(data.row?'Без оценки':'Нет записи'):points(data.rating)+' / 10'}}</strong>
        <span>{{status}}</span>
        <BodyStrip :days="data.days"/>
      </template>
      <template v-else>
        <div class="heading">
          <span class="icon" style="--tone:#ff729d"><UiIcon name="heart"/></span>
          <div>Самочувствие<span>{{status}}</span></div>
          <b>{{data.rating===null&&!ready?'В 19:00':points(data.rating)+' / 10'}}</b>
        </div>
        <div class="week"><BodyStrip :days="data.days"/><span>Ср. {{points(data.average)}} / 10</span></div>
      </template>
    </RouterLink>
    <button v-if="summary" @click="mode=ready?'scores':'notes'">{{!ready?'Наблюдения':data.rating===null?'Оценить':'Изменить'}}</button>
    <WellbeingEditor v-if="mode" :mode="mode" :available="ready" @close="mode=null"/>
  </section>
</template>
<style scoped>
.heading,.week{display:flex;align-items:center;gap:10px}
.heading div{flex:1;font-size:14px;font-weight:600}
.heading span:not(.icon),.heading b,.week span{display:block;color:var(--soft);font-size:12px;font-weight:500}
.heading b,.week span{white-space:nowrap}
.week{margin:9px 0 0 46px;justify-content:space-between;--cell-font:10px;--cell-height:21px;--cell-gap:4px}
.week .strip{flex:1;max-width:171px}
@media(max-width:375px){.week{margin-left:0}}
</style>
