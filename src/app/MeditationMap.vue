<script setup lang="ts">
import {computed,onMounted,ref} from 'vue'
import { selected, today } from './calendar'
import BodyHeatGrid from './BodyHeatGrid.vue'
import {summary} from '../modules/meditation'
import {practice} from './history'
import { label } from '../shared/format'
import {period,practiceCells,practiceDay,practiceWeek,selectedSessions} from './meditation-view'
defineEmits<{close:[]}>()
const dialog=ref<HTMLDialogElement>()
onMounted(()=>dialog.value?.showModal())
const month=computed(()=>period(30))
const all=computed(()=>summary(practice.value,'0001-01-01',selected.value,today.value))
</script>
<template>
  <dialog ref="dialog" data-revision-guard @cancel.prevent="$emit('close')">
    <button aria-label="К медитации" @click="$emit('close')">‹ Медитация</button>
    <h2>Тепловая карта</h2>
    <section>
      <div class="line"><b>Минуты практики</b><p>12 недель</p></div>
      <BodyHeatGrid grid-class="practice-grid" :cells="practiceCells"/>
      <p class="legend"><span v-for="(name,key) in {short:'1–5 мин',long:'6+ мин',empty:'Нет записи',future:'Будущее'}" :key="key"><i :class="key"/>{{name}}</span></p>
    </section>
    <section>
      <b>{{label(selected)}} · {{practiceDay?practiceDay+' мин':'Нет записи'}}</b>
      <p v-for="s in selectedSessions" :key="s.id">{{s.minutes}} мин {{s.note}}</p>
      <div class="line" v-for="[n,data] in [['7 дней',practiceWeek],['30 дней',month],['Всего',all]] as const" :key="n">
        {{n}} <p>{{data.minutes}} мин · дней практики {{data.days}}</p>
      </div>
    </section>
  </dialog>
</template>
<style scoped>
dialog{background:var(--bg);max-height:92dvh;overscroll-behavior:contain;overflow-wrap:anywhere;padding:12px}
h2{font-size:26px}button{background:none;color:var(--mint);padding:0}
section{padding:12px;margin-top:12px}
.legend{display:flex;flex-wrap:wrap;font-size:11px;gap:9px;margin-top:14px}
i{display:inline-block;border-radius:3px;width:11px;height:11px;margin-right:4px}
.short{background:#295249}.long{background:#66aa99}.empty{background:#222735}.future{border:1px dashed #515b72}
</style>
