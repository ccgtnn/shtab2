<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import UiIcon from '../shared/ui/UiIcon.vue'
import {getMedicineTotals,getMedicineVersion,type IntakeKey} from '../modules/medicine'
import {busy,commitMedicine,medicineData} from './history'
import { selected, today } from './calendar'
import { shift } from '../shared/calendar'
import {intakes,legacy,progress,weekdays} from './medicine-view'
import MedicineStrip from './MedicineStrip.vue'

const props=defineProps<{compact?:boolean}>()
defineEmits<{edit:[id:string],history:[id:string]}>()
const expanded=ref(false)
const rows=computed(()=>props.compact&&!expanded.value?intakes.value.slice(0,1):intakes.value)
const week=computed(()=>getMedicineTotals(medicineData.value,shift(selected.value,-6),selected.value,today.value))
const future=computed(()=>selected.value>today.value)
const error=ref(''),pending=ref(false)
const courses=computed(()=>new Map(medicineData.value.medicines.map(m=>[m.id,m])))
function repeat(id:string){
  const days=getMedicineVersion(medicineData.value,id,selected.value)?.weekdays
  return days?days.map(n=>weekdays[n-1]).join(', '):'Каждый день'
}
const taps=new Map<string,number>()
watch(selected,()=>{taps.clear();expanded.value=false;error.value=''})
async function mark({date,slotId,medicineId,taken}:IntakeKey&{taken:boolean}){
  const now=performance.now()
  if(pending.value||busy.value||future.value||now-(taps.get(slotId)??-Infinity)<350)return
  taps.set(slotId,now)
  pending.value=true
  error.value=''
  try{await commitMedicine({kind:'mark',key:{date,slotId,medicineId},taken:!taken})}
  catch(e){taps.delete(slotId);error.value=e instanceof Error?e.message:'Ошибка сохранения'}
  finally{pending.value=false}
}
</script>
<template>
  <div :class="{compact,metric:compact}">
    <RouterLink v-if="compact&&!rows.length" class="today-row" to="/body/medicine">
      <UiIcon name="pill"/><div>Лекарства<span class="detail">На этот день приёмов нет</span></div>
    </RouterLink>
    <p v-if="!compact&&future">Запланировано · {{rows.length}}. Отметить можно в день приёма или позже.</p>
    <p v-else-if="!compact&&rows.length">Принято {{progress.taken}} из {{progress.planned}}</p>
    <p v-if="legacy">Отметка из старой версии · без сведений о лекарстве</p>
    <p v-if="!compact&&!rows.length">На этот день приёмов нет</p>
    <p v-if="error" role="alert">{{error}}</p>
    <article v-for="(r,i) in rows" :key="r.slotId" :class="{card:!compact}">
      <div v-if="compact" class="today-row">
        <RouterLink to="/body/medicine" :aria-label="'Лекарства · '+r.name+' · '+r.time">
          <UiIcon name="pill"/>
          <div class="copy">{{r.name}}<span class="detail">{{r.time}} · {{r.dosage}}</span></div>
        </RouterLink>
        <button v-if="i===0&&intakes.length>1" class="more" :aria-expanded="expanded"
          :aria-label="expanded?'Свернуть':'Все приёмы · '+intakes.length+' ↓'" @click="expanded=!expanded">
          {{progress.taken}}/{{progress.planned}} {{expanded?'↑':'↓'}}
        </button>
      </div>
      <div v-else class="info"><b>{{r.name}}</b><p>{{r.time}} · {{r.dosage}}</p><p>{{repeat(r.medicineId)}}</p></div>
      <div v-if="!compact" class="tools">
        <button v-if="!courses.get(r.medicineId)?.archivedOn && (courses.get(r.medicineId)?.endsOn??today)>=today" :aria-label="'Изменить · '+r.name" @click="$emit('edit',r.medicineId)"><UiIcon name="pencil"/></button>
        <button class="green" :aria-label="'История · '+r.name" @click="$emit('history',r.medicineId)"><UiIcon name="activity"/></button>
      </div>
      <div v-if="!compact"><p>{{shift(selected,-6).slice(8)}}.{{shift(selected,-6).slice(5,7)}} – {{selected.slice(8)}}.{{selected.slice(5,7)}}</p><MedicineStrip :id="r.medicineId"/></div>
      <button class="intake-toggle green" :disabled="future||busy||pending" :aria-pressed="!future&&r.taken" :aria-label="r.name+' · '+r.time+' · '+r.dosage" @click="mark(r)">
        <UiIcon v-if="compact" :name="r.taken?'check':'ring'"/>
        <template v-else><UiIcon v-if="r.taken && !future" name="check"/>{{future?'По плану':r.taken?'Принято':'Отметить'}}</template>
      </button>
    </article>
    <div v-if="compact" class="trend"><MedicineStrip/><span>{{week.planned?week.taken+' из '+week.planned:'—'}}</span></div>
  </div>
</template>
<style scoped>
article{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px;margin-top:10px}
article.card{gap:12px;margin-top:0}article.card+article.card{margin-top:13px}
.info{font-size:16px}.info p{font-size:12px;margin:2px 0}.tools{display:flex;gap:4px;justify-self:end}
button{padding:0;font-size:13px;border-radius:11px}
.tools button:first-child:not(.green){background:#222735;color:var(--soft)}
.intake-toggle{min-width:108px}
.intake-toggle[aria-pressed=true]{background:#29483f}
.compact a{display:flex;align-items:center;gap:10px}
.compact svg{flex:none}
.compact article{margin:0}
.compact article+article{margin-top:8px}
.compact .intake-toggle{min-width:44px;border-radius:12px}
.more{background:none;color:var(--mint);font-size:12px;flex:none}
@media(max-width:359px){.compact .today-row{gap:2px}.compact article{gap:4px}}
[role=alert]{color:#ffa4ab;position:sticky;top:60px;background:var(--panel)}
@media(max-width:360px){article.card{padding:11px;--cell-gap:2px;--cell-font:9px}.intake-toggle{min-width:94px}}
</style>
