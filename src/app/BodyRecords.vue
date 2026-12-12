<script setup lang="ts">
import {computed,ref,shallowRef,onBeforeUnmount} from 'vue'
import {useRouter} from 'vue-router'
import {type Night,duration} from '../modules/sleep'
import {score,type Wellbeing} from '../modules/wellbeing'
import type {Weight} from '../modules/weight'
import type {Session} from '../modules/meditation'
import {getMedicineVersion,type Medicine} from '../modules/medicine'
import {selected,today} from './calendar'
import {busy,entries,measurements,nights,ratings,practice,medicineData,exercises,commitSleep,commitEntry,commitMeditation,planBaseline} from './history'
import {times} from './sleep-view'
import {names,type Kind} from './home-view'
import {kilograms} from './weight-view'
import {useEvening} from './wellbeing-view'
import type {RecordRow,Category} from './record-types'
import SleepEditor from './SleepEditor.vue'
import WeightEditor from './WeightEditor.vue'
import WeightUndo from './WeightUndo.vue'
import WellbeingEditor from './WellbeingEditor.vue'
import MeditationEditor from './MeditationEditor.vue'
import MedicineEditor from './MedicineEditor.vue'
import MedicineHistory from './MedicineHistory.vue'
import HomeEditor from './HomeEditor.vue'
import OcdEditor from './OcdEditor.vue'

const props=defineProps<{category:Category,day:string}>()
const router=useRouter()
const original=selected.value
onBeforeUnmount(()=>{selected.value=original})
const sleep=ref<InstanceType<typeof SleepEditor>>(),undoWeight=ref<InstanceType<typeof WeightUndo>>()
const mass=shallowRef<Weight|null>(),session=shallowRef<Session|null>(),course=shallowRef<Medicine|null>()
const history=ref(''),home=ref<{date:string,kind:Kind,id:string}>()
const mode=ref<'scores'|'notes'|'delete'>(),ready=props.category==='wellbeing'?useEvening():ref(false)
const ocd=ref<HTMLDialogElement>(),editing=ref(false)
const error=ref(''),undo=shallowRef<()=>Promise<void>>()
function wellbeing(date:string,kind?:typeof mode.value){
  selected.value=date
  mode.value=kind??(ready.value?'scores':'notes')
}
function rating(date:string){
  selected.value=date
  editing.value=true
  ocd.value?.showModal()
}
function strength(date:string){
  return router.push({name:'session',params:{date},query:{records:'1'}})
}
function add(){
  const date=props.day>today.value?today.value:props.day
  selected.value=date
  switch(props.category){
    case 'weight':mass.value=null;break
    case 'sleep':sleep.value?.open(date);break
    case 'wellbeing':wellbeing(date);break
    case 'ocd':rating(date);break
    case 'medicine':course.value=null;break
    case 'meditation':session.value=null;break
    case 'workouts':void strength(date)
  }
}
async function run(action:()=>Promise<void>){
  if(busy.value)return
  error.value=''
  try{await action()}
  catch(e){error.value=(e as Error).message}
}
function removeNight(row:Night){
  if(!confirm('Удалить запись сна за '+row.date+'?'))return
  void run(async()=>{
    await commitSleep({kind:'remove',id:row.id},planBaseline())
    undo.value=()=>commitSleep({kind:'restore',row},planBaseline())
  })
}
function removedEntry(row:Wellbeing){
  undo.value=()=>commitEntry({kind:'restore',row},planBaseline())
}
function removedSession(row:Session){
  undo.value=()=>commitMeditation({kind:'restore',row},planBaseline(),crypto.randomUUID())
}
function list():RecordRow[]{
  switch(props.category){
    case 'sleep':return nights.value.map(n=>({key:n.id,title:n.kind==='interval'?times(n).bed+' → '+times(n).wake:Math.round(duration(n)!)+' мин',date:n.date,detail:n.date+(n.rating!=null?' · '+n.rating+' / 10':''),
      edit:()=>sleep.value?.open(n.date),extra:[{label:'Удалить',run:()=>removeNight(n)}]}))
    case 'weight':return measurements.value.map(w=>({key:w.id,title:kilograms(w.grams)+' кг',date:w.date,detail:w.date,edit:()=>mass.value=w}))
    case 'meditation':return practice.value.map(s=>({key:s.id,title:s.minutes+' мин',date:s.date,detail:s.date,edit:()=>session.value=s}))
    case 'ocd':return ratings.value.map(r=>({key:r.id,title:r.score+' / 100',date:r.date,detail:r.date,edit:()=>rating(r.date)}))
    case 'wellbeing':return entries.value.map(r=>({key:r.id,title:score(r)===null?'Заметки':score(r)+' из 10',date:r.date,detail:r.date,
      edit:()=>wellbeing(r.date),extra:[{label:'Заметки',run:()=>wellbeing(r.date,'notes')},{label:'Удалить',run:()=>wellbeing(r.date,'delete')}]}))
    case 'medicine':return medicineData.value.medicines.map(m=>{
      const v=getMedicineVersion(medicineData.value,m.id,today.value)??m.versions.at(-1)!
      const archived=m.archivedOn || (m.endsOn&&m.endsOn<today.value)
      return {key:m.id,title:v.name,detail:(archived?'Архив · ':'')+v.slots.map(s=>s.time).join(', '),
        edit:archived?undefined:()=>course.value=m,extra:[{label:'История',run:()=>history.value=m.id}]}
    })
    case 'workouts':return [
      ...exercises.value.sessions.map(s=>({key:s.id,title:s.exercises.map(e=>e.name).join(', '),detail:s.date,date:s.date,edit:()=>strength(s.date)})),
      ...exercises.value.home.map(r=>({key:r.id,title:names[r.exercise]+' · '+r.reps,detail:r.date,date:r.date,
        edit:()=>home.value={date:r.date,kind:r.exercise,id:r.id}}))]
    default:return []
  }
}
const rows=computed(()=>list().sort((a,b)=>(b.date??'').localeCompare(a.date??'')))
</script>
<template>
  <slot :rows="rows" :add="add"/>
  <p v-if="error" role="alert">{{error}}</p>
  <button class="record-undo" v-if="undo" :disabled="busy" @click="run(async()=>{await undo!();undo=undefined})">Восстановить запись</button>
  <SleepEditor v-if="category==='sleep'" ref="sleep"/>
  <WeightEditor v-if="mass!==undefined" :initial="mass" :day="day" @close="mass=undefined" @removed="undoWeight?.removed($event)"/>
  <WeightUndo ref="undoWeight"/>
  <MeditationEditor v-if="session!==undefined" managed :initial="session??undefined" @close="session=undefined" @removed="removedSession"/>
  <MedicineEditor v-if="course!==undefined" :course="course" @close="course=undefined"/>
  <MedicineHistory v-if="history" :id="history" @close="history=''"/>
  <WellbeingEditor v-if="mode" :mode="mode" :available="ready" @removed="removedEntry" @close="mode=undefined"/>
  <HomeEditor v-if="home" managed :initial-id="home.id" :date="home.date" :kind="home.kind" @close="home=undefined"/>
  <dialog ref="ocd" data-revision-guard @close="editing=false" @cancel="busy && $event.preventDefault()">
    <OcdEditor v-if="editing" quick managed @close="ocd?.close()"/>
  </dialog>
</template>
<style scoped>
.record-undo{position:fixed;bottom:calc(16px + var(--inset));left:50%;transform:translateX(-50%);max-width:94vw;white-space:nowrap}
</style>
