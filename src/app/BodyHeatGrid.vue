<script setup lang="ts">
import {computed,ref} from 'vue'
import { selected, today } from './calendar'
import { shift } from '../shared/calendar'
import { label } from '../shared/format'
const props=defineProps<{gridClass:string,cells:(start:string,count:number)=>{date:string,label:string,state:string,style?:Record<string,string>}[]}>()
function first(day:string){
  if(day<'0001-03-26')return '0001-01-01'
  return shift(day,-77-(new Date(day+'T12:00Z').getUTCDay()+6)%7)
}
const start=ref(first(selected.value))
const grid=computed(()=>props.cells(start.value,84))
const last=computed(()=>first(today.value))
function later(){
  const next=shift(start.value,84)
  start.value=next>last.value?last.value:next
}
</script>
<template>
  <div class="line"><button aria-label="Раньше" :disabled="start<'0001-05-01'" @click="start=shift(start,-84)">‹</button>
    {{label(start,{month:'short',year:'2-digit'})}} – {{label(grid[83]!.date,{month:'short',year:'2-digit'})}}
    <button aria-label="Позже" :disabled="start>=last" @click="later">›</button>
  </div>
  <div class="grid" :class="gridClass">
    <span v-for="d in ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']" :key="d">{{d}}</span>
    <button v-for="d in grid" :key="d.date" :data-date="d.date" :disabled="d.date>today||d.date<'0001-01-30'" :aria-label="d.label" :title="d.label" :style="d.style" :class="[d.state,{chosen:d.date===selected}]" @click="selected=d.date"/>
  </div>
</template>
<style scoped>
.line button{background:none;color:var(--mint);padding:0}
.grid{display:grid;grid-template-rows:repeat(7,1fr);grid-template-columns:20px repeat(12,minmax(0,1fr));grid-auto-flow:column;gap:4px;align-items:center;color:var(--soft);font-size:11px}
.grid button{padding:0;color:inherit;width:100%;min-width:0;min-height:24px;aspect-ratio:1;border-radius:4px}
.grid .chosen{outline:1px solid var(--mint);outline-offset:-1px}
</style>
