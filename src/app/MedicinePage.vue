<script setup lang="ts">
import {lazy} from './chunks'
import {computed,ref} from 'vue'
import UiIcon from '../shared/ui/UiIcon.vue'
import {getCourses,getMedicineVersion,type Medicine} from '../modules/medicine'
import { selected, title, today } from './calendar'
import { shift } from '../shared/calendar'
import {medicineData} from './history'
import BodyTabs from './BodyTabs.vue'
import MedicineIntakes from './MedicineIntakes.vue'
const MedicineEditor=lazy(()=>import('./MedicineEditor.vue'))
const MedicineHistory=lazy(()=>import('./MedicineHistory.vue'))

const editing=ref<Medicine|null>(),history=ref('')
const courses=computed(()=>{
  const c=getCourses(medicineData.value,today.value)
  return [
    {title:'Мои лекарства',rows:[...c.active,...c.upcoming].filter(m=>!m.archivedOn)},
    {title:'Архив и завершённые курсы',rows:[...c.archived,...c.finished,...[...c.active,...c.upcoming].filter(m=>m.archivedOn)]},
  ]
})
function name(m:Medicine){
  return (getMedicineVersion(medicineData.value,m.id,today.value)??[...m.versions].reverse().find(v=>v.effectiveFrom<=(m.archivedOn??today.value))??m.versions[0]!).name
}
function choose(date:string){
  if(date.length===10&&date>='0001-04-01'&&date<='9999-12-24')selected.value=date
}
</script>
<template>
  <header>
    <div class="line">
      <label class="calendar">{{title}}<input type="date" aria-label="Дата просмотра" :value="selected" min="0001-04-01" max="9999-12-24" @change="choose(($event.target as HTMLInputElement).value)"></label>
      <button aria-label="Предыдущий день" @click="choose(shift(selected,-1))"><UiIcon name="left"/></button>
      <button aria-label="Следующий день" @click="choose(shift(selected,1))"><UiIcon name="right"/></button>
    </div>
    <BodyTabs/>
  </header>
  <div class="line"><h2>Расписание приёма</h2><button class="green" @click="editing=null">+ Добавить</button></div>
  <MedicineIntakes @history="history=$event" @edit="editing=medicineData.medicines.find(m=>m.id===$event)"/>
  <details v-for="(group,i) in courses" :key="group.title">
    <summary>{{group.title}} · {{group.rows.length}}</summary>
    <p v-if="!group.rows.length">Здесь пока пусто</p>
    <div v-for="m in group.rows" :key="m.id" class="line">
      <div>{{name(m)}}<p>С {{m.startsOn}}{{m.archivedOn?' · Архив с '+shift(m.archivedOn,1):m.endsOn?' по '+m.endsOn:''}}</p></div>
      <button v-if="!i" :aria-label="'Изменить · '+name(m)" @click="editing=m"><UiIcon name="pencil"/></button>
      <button class="green" :aria-label="'История · '+name(m)" @click="history=m.id"><UiIcon name="activity"/></button>
    </div>
  </details>
  <MedicineEditor v-if="editing!==undefined" :course="editing" @close="editing=undefined"/>
  <MedicineHistory v-if="history&&medicineData.medicines.some(m=>m.id===history)" :id="history" @close="history=''"/>
</template>
<style scoped>
header{padding-top:12px}.calendar{background:none;color:var(--mint);padding:0;font-size:16px;margin-right:auto}
header button,details button:not(.green){color:var(--soft);background:var(--panel)}
summary{cursor:pointer;color:var(--mint);padding:12px 0}
details{border-top:1px solid var(--edge)}details .line>div{flex:1}
@media(max-width:360px){h2{font-size:16px}}
</style>
