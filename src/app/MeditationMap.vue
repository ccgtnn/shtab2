<script setup lang="ts">
import {computed,onMounted,ref} from 'vue'
import {selected,shift,today} from './demo'
import {summary} from '../modules/meditation'
import {practice} from './history'
import {label} from './sleep-view'
import {period,practiceCells,practiceDay,practiceWeek,selectedSessions} from './meditation-view'
defineEmits<{close:[]}>()
const dialog=ref<HTMLDialogElement>()
onMounted(()=>dialog.value?.showModal())
function first(day:string){
  if(day<'0001-03-26')return '0001-01-01'
  return shift(day,-77-(new Date(day+'T12:00Z').getUTCDay()+6)%7)
}
const start=ref(first(selected.value))
const grid=computed(()=>practiceCells(start.value,84))
const month=computed(()=>period(30))
const all=computed(()=>summary(practice.value,'0001-01-01',selected.value,today.value))
const last=computed(()=>first(today.value))
function later(){
  const next=shift(start.value,84)
  start.value=next>last.value?last.value:next
}
</script>
<template>
  <dialog ref="dialog" data-revision-guard @cancel.prevent="$emit('close')">
    <button aria-label="К медитации" @click="$emit('close')">‹ Медитация</button>
    <h2>Тепловая карта</h2>
    <section>
      <div class="line"><b>Минуты практики</b><p>12 недель</p></div>
      <div class="line"><button aria-label="Раньше" :disabled="start<'0001-05-01'" @click="start=shift(start,-84)">‹</button>
        {{label(start,{month:'short',year:'2-digit'})}} – {{label(grid[83]!.date,{month:'short',year:'2-digit'})}}
        <button aria-label="Позже" :disabled="start>=last" @click="later">›</button>
      </div>
      <div class="practice-grid">
        <span v-for="d in ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']" :key="d">{{d}}</span>
        <button v-for="d in grid" :key="d.date" :data-date="d.date" :disabled="d.date>today||d.date<'0001-01-30'" :aria-label="d.label" :title="d.label" :class="[d.state,{chosen:d.date===selected}]" @click="selected=d.date"/>
      </div>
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
.practice-grid{display:grid;grid-template-rows:repeat(7,1fr);grid-template-columns:20px repeat(12,minmax(0,1fr));grid-auto-flow:column;gap:4px;align-items:center;color:var(--soft);font-size:11px}
.practice-grid button{width:100%;min-width:0;min-height:0;aspect-ratio:1;border-radius:4px}
.legend{display:flex;flex-wrap:wrap;font-size:11px;gap:9px;margin-top:14px}
i{display:inline-block;border-radius:3px;width:11px;height:11px;margin-right:4px}
.short{background:#295249}.long{background:#66aa99}.empty{background:#222735}.future{border:1px dashed #515b72}
</style>
