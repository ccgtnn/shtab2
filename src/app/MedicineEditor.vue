<script setup lang="ts">
import {computed,onMounted,ref} from 'vue'
import {getMedicineVersion,type Medicine,type MedicineVersion} from '../modules/medicine'
import { selected, today } from './calendar'
import { shift } from '../shared/calendar'
import {busy,commitMedicine,medicineData,planBaseline} from './history'
import {weekdays} from './medicine-view'

const {course}=defineProps<{course:Medicine|null}>()
const emit=defineEmits<{close:[]}>()
const dialog=ref<HTMLDialogElement>()
onMounted(()=>dialog.value?.showModal())
let base=planBaseline()
const marked=computed(()=>medicineData.value.marks.some(m=>m.medicineId===course?.id&&m.date===today.value))
const earliest=computed(()=>[course?.startsOn??'',marked.value?shift(today.value,1):today.value].sort()[1]!)
const start=ref(course?.startsOn??selected.value),end=ref(course?.endsOn??'')
const effective=ref(selected.value>earliest.value&&(!end.value||selected.value<=end.value)?selected.value:earliest.value)
const name=ref(''),dosage=ref('')
const repeat=ref('daily'),days=ref<number[]>([])
const slot=()=>({id:crypto.randomUUID(),time:''})
const slots=ref<{id:string,time:string}[]>([])
function fields(){
  return JSON.stringify([name.value,dosage.value,repeat.value,days.value,slots.value])
}
let original=''
function load(version?:MedicineVersion){
  name.value=version?.name??''
  dosage.value=version?.dosage??''
  repeat.value=version?.weekdays?'custom':'daily'
  days.value=[...(version?.weekdays??[])]
  slots.value=version?.slots.map(s=>({...s}))??[{...slot(),time:'09:30'}]
  original=fields()
}
// Keep the schedule and revision from the same snapshot throughout the edit.
const snapshot=medicineData.value
load(course?getMedicineVersion(snapshot,course.id,effective.value)??course.versions.at(-1):undefined)
function changeDate(event:Event){
  const input=event.target as HTMLInputElement
  if(!course||!input.validity.valid||input.value===effective.value)return
  const version=getMedicineVersion(snapshot,course.id,input.value)
  if(!version||(fields()!==original&&!window.confirm('Открыть расписание на выбранную дату? Несохранённые изменения будут потеряны.'))){
    input.value=effective.value
    return
  }
  effective.value=input.value
  load(version)
}
const replacing=computed(()=>effective.value>today.value&&course?.versions.some(v=>v.effectiveFrom===effective.value))
const error=ref(''),pending=ref(false),confirming=ref(false)
const locked=computed(()=>!!course&&!!end.value&&earliest.value>end.value)
const id=course?.id??crypto.randomUUID()
function toggle(n:number){
  days.value=days.value.includes(n)?days.value.filter(d=>d!==n):[...days.value,n].sort()
}
async function save(archive=false){
  if(pending.value||busy.value)return
  if(!archive){
    if(!name.value.trim()||!dosage.value.trim())return error.value='Укажите название и дозировку.'
    if(repeat.value==='custom'&&!days.value.length)return error.value='Выберите дни недели.'
    if(new Set(slots.value.map(s=>s.time)).size!==slots.value.length)return error.value='Время приёмов не должно совпадать.'
    if(end.value&&end.value<start.value)return error.value='Окончание курса не может быть раньше начала.'
  }
  if(!archive&&replacing.value&&!window.confirm('Заменить запланированную версию с '+effective.value+'?'))return
  const version={name:name.value,dosage:dosage.value,effectiveFrom:course?effective.value:start.value,
    weekdays:repeat.value==='daily'?null:[...days.value],slots:slots.value.map(s=>({...s}))}
  pending.value=true
  try{
    await commitMedicine(archive?{kind:'archive',id}:course?{kind:'revise',id,version}:
      {kind:'create',row:{id,startsOn:start.value,endsOn:end.value||null,versions:[version],archivedOn:null}},base)
    emit('close')
  }catch(e){
    error.value=e instanceof Error?e.message:'Не удалось сохранить.'
    const fresh=medicineData.value.medicines.find(m=>m.id===id)
    if(!course||JSON.stringify(fresh)===JSON.stringify(course))base=planBaseline()
    else error.value+=' Курс изменился. Скопируйте ввод и откройте форму заново.'
  }finally{pending.value=false}
}
</script>
<template>
  <dialog ref="dialog" data-revision-guard @cancel.prevent="!pending&&emit('close')">
    <div v-if="confirming">
      <h2>В архив · {{name}}?</h2>
      <p>С завтрашнего дня приёмов не будет. История и расписание на сегодня сохранятся. Правки формы не применятся.</p>
      <div class="actions"><button :disabled="pending" @click="confirming=false">Назад</button><button class="gold" :disabled="pending" @click="save(true)">Архивировать</button></div>
    </div>
    <form v-else @input="error=''" @submit.prevent="save()">
      <h2>{{course?'Настроить приём':'Добавить лекарство'}}</h2>
      <label>Название<input v-model="name" placeholder="Введите название" required></label>
      <label>Дозировка<input v-model="dosage" placeholder="Ваша дозировка" required></label>
      <template v-if="course">
        <p>Курс с {{start}} {{end?'по '+end:'без даты окончания'}}. Для досрочного завершения отправьте в архив.</p>
        <p v-if="marked">Сегодня уже есть отметки. Изменить расписание можно с завтрашнего дня.</p>
        <label v-if="!locked">Изменить с<input :value="effective" @change="changeDate" type="date" required :min="earliest" :max="end||'9999-12-31'"></label>
        <p v-else>Курс заканчивается сегодня. Отмеченное расписание сохранено.</p>
        <p v-if="replacing">На эту дату уже запланирована версия. Сохранение заменит её.</p>
        <p v-if="course.versions.some(v=>v.effectiveFrom>effective)">Правки действуют до следующей запланированной версии.</p>
      </template>
      <div v-else class="dates">
        <label>Начало<input v-model="start" required type="date" max="9999-12-31"></label>
        <label>Конец (необязательно)<input v-model="end" type="date" :min="start" max="9999-12-31"></label>
      </div>
      <label>Повтор<select v-model="repeat"><option value="daily">Каждый день</option><option value="custom">По дням недели</option></select></label>
      <div v-if="repeat==='custom'" class="days"><button v-for="(day,i) in weekdays" :key="day" type="button" :aria-pressed="days.includes(i+1)" @click="toggle(i+1)">{{day}}</button></div>
      <div>
        Время
        <div v-for="(s,i) in slots" :key="s.id" class="line">
          <input type="time" v-model="s.time" required :aria-label="'Приём '+(i+1)">
          <button type="button" v-if="slots.length>1" :aria-label="'Удалить время '+(i+1)" @click="slots.splice(i,1)">×</button>
        </div>
      </div>
      <button type="button" @click="slots.push(slot())">+ Время</button>
      <div class="actions"><button type="button" :disabled="pending" @click="emit('close')">Отмена</button><button class="green" :disabled="locked||pending||busy">{{course?'Сохранить':'Добавить'}}</button></div>
      <button v-if="course" type="button" class="gold" :disabled="pending" @click="confirming=true">В архив</button>
    </form>
    <p v-if="error" role="alert">{{error}}</p>
  </dialog>
</template>
<style scoped>
dialog{max-height:90dvh;overflow:auto;overflow-wrap:anywhere;overscroll-behavior:contain}
form{grid-template-columns:minmax(0,1fr);color:var(--soft);font-size:13px;gap:11px}
h2{color:white;font-size:21px;margin:0}
input,select{min-width:0;color:white;min-height:44px;scroll-margin:60px}
select{display:block;background:var(--bg);border:1px solid var(--edge);width:100%;border-radius:10px;padding:10px;margin-top:6px;font-size:16px}
.days,.dates{display:grid;grid-template-columns:repeat(7,1fr);gap:3px}
.dates{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:end}
.days button{min-width:0;padding:0;font-size:12px}
button:not(.green,.gold,[aria-pressed=true]){background:#222735;color:white}
[role=alert]{position:sticky;bottom:0;color:#ffb9bf;background:var(--panel);padding:6px}
@media(max-width:375px){.dates{grid-template-columns:minmax(0,1fr)}}
</style>
