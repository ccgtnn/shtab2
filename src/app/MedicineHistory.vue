<script setup lang="ts">
import {computed,onMounted,ref} from 'vue'
import {getMedicineTotals,getMedicineVersion,getIntakes} from '../modules/medicine'
import {medicineData} from './history'
import { selected, today } from './calendar'
import { shift } from '../shared/calendar'
import {cells,states,weekdays} from './medicine-view'
import { label } from '../shared/format'
import MedicineStrip from './MedicineStrip.vue'

const props=defineProps<{id:string}>()
defineEmits<{close:[]}>()
const dialog=ref<HTMLDialogElement>()
onMounted(()=>dialog.value?.showModal())
const start=computed(()=>shift(selected.value,-77-(new Date(selected.value+'T12:00Z').getUTCDay()+6)%7))
const grid=computed(()=>cells(start.value,84,props.id))
const version=computed(()=>getMedicineVersion(medicineData.value,props.id,selected.value))
const rows=computed(()=>getIntakes(medicineData.value,selected.value,props.id))
const week=computed(()=>getMedicineTotals(medicineData.value,shift(selected.value,-6),selected.value,today.value,props.id))
const day=computed(()=>getMedicineTotals(medicineData.value,selected.value,selected.value,today.value,props.id))
function choose(date:string){
  if(date.length===10&&date>='0001-04-01'&&date<='9999-12-24')selected.value=date
}
</script>
<template>
  <dialog class="med-calendar" ref="dialog" data-revision-guard @cancel.prevent="$emit('close')">
    <button aria-label="К лекарствам" @click="$emit('close')">‹  Лекарства</button>
    <h2>{{version?.name??'История курса'}}</h2>
    <p v-if="version">{{version.dosage}} · {{version.weekdays?.map(n=>weekdays[n-1]).join(', ')??'Каждый день'}} · {{version.slots.map(s=>s.time).join(', ')}}</p>
    <section>
      <div class="line"><b>Принято за 7 дней</b><p>{{week.planned?week.taken+' из '+week.planned:'—'}}</p></div>
      <MedicineStrip :id="id"/>
    </section>
    <section>
      <div class="line"><b>Тепловая карта</b><p>12 недель</p></div>
      <div class="line"><button aria-label="Раньше" @click="choose(shift(selected,-84))">‹</button>{{label(start,{month:'short',year:'2-digit'})}} – {{label(grid[83]!.date,{month:'short',year:'2-digit'})}}<button aria-label="Позже" @click="choose(shift(selected,84))">›</button></div>
      <div class="grid">
        <span v-for="d in weekdays" :key="d">{{d}}</span>
        <button v-for="d in grid" :key="d.date" :class="[d.state,{chosen:selected===d.date}]" :aria-label="d.label" :title="d.label" @click="choose(d.date)"/>
      </div>
      <div class="legend"><span v-for="(text,state) in states" :key="state"><i :class="state"/>{{text}}</span></div>
    </section>
    <div class="line"><input aria-label="Дата истории" type="date" :value="selected" @change="choose(($event.target as HTMLInputElement).value)">
      {{selected>today?'План · '+rows.length:day.planned?day.taken+' из '+day.planned:'Нет плана'}}
    </div>
    <p v-for="r in rows" :key="r.slotId">{{r.time}} · {{selected>today?'По плану':r.taken?'Принято':'Без отметки'}}</p>
  </dialog>
</template>
<style scoped>
dialog{background:var(--bg);max-height:92dvh;overflow-wrap:anywhere;overscroll-behavior:contain;padding:12px}
button{background:none;color:var(--mint);padding:0}
h2{font-size:26px;margin:8px 0}
section{margin:12px 0;padding:10px 13px 15px}
.grid{display:grid;grid-template-rows:repeat(7,1fr);grid-template-columns:22px repeat(12,minmax(0,1fr));grid-auto-flow:column;gap:4px;align-items:center;font-size:11px;color:var(--soft)}
.grid button{min-width:0;min-height:0;width:100%;aspect-ratio:1;border-radius:4px}
.legend{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;font-size:11px;color:var(--soft)}
i{display:inline-block;width:11px;height:11px;border-radius:3px;margin-right:4px}
input{min-height:44px;background:var(--panel);border:0;border-radius:10px;padding:6px;font-size:16px}
</style>
