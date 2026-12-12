<script setup lang="ts">
import {computed,onMounted,onUnmounted,ref,watch,nextTick} from 'vue'
import {useRoute,onBeforeRouteLeave,onBeforeRouteUpdate} from 'vue-router'
import {history,type Session} from '../modules/workouts'
import {commitStrength,exercises,planBaseline} from './history'
import { selected } from './calendar'
import { label } from '../shared/format'
import {catalog,previousResults,draft,kg,finish,id,type DraftRow} from './strength-view'
import StrengthWeek from './StrengthWeek.vue'
import StrengthRow from './StrengthRow.vue'
import StrengthPicker from './StrengthPicker.vue'

const route=useRoute()
const props=defineProps<{date:string}>()
const current=computed(()=>history(exercises.value,props.date,props.date)[0])
const options=computed(()=>catalog(exercises.value))
const previous=computed(()=>previousResults(exercises.value,props.date))
const original=ref(current.value)
const deleted=ref<Session>()
let baseline=planBaseline()
function initialDraft(){
  if(original.value)return draft(original.value)
  // Identifiers are shared across dates. Only earlier results can supply a weight.
  const rows:DraftRow[]=[]
  for(const item of options.value.values()){
    const prior=previous.value.get(item.exerciseId)?.row
    rows.push({exerciseId:item.exerciseId,name:item.name,
      weight:item.weighted?(prior?.grams?kg(prior.grams):''):null,sets:[]})
  }
  return {id:id(),date:props.date,exercises:rows}
}
const form=ref(initialDraft())
const initial=ref(JSON.stringify(form.value))
const dirty=computed(()=>JSON.stringify(form.value)!==initial.value)
const hasSets=computed(()=>form.value.exercises.some(e=>e.sets.length))
const picker=ref(false),waiting=ref(false),error=ref(''),conflict=ref(false)
const confirmDelete=ref<HTMLDialogElement>()
function load(){
  original.value=current.value
  form.value=initialDraft()
  initial.value=JSON.stringify(form.value)
  baseline=planBaseline()
  conflict.value=false
  error.value=''
}
watch(exercises,()=>{
  if(!waiting.value&&!dirty.value&&!picker.value&&!deleted.value&&!confirmDelete.value?.open)load()
})
function leave(){
  return !waiting.value&&(!dirty.value||confirm('Выйти без сохранения тренировки?'))
}
onBeforeRouteLeave(leave)
onBeforeRouteUpdate(leave)
function warn(e:BeforeUnloadEvent){
  if(dirty.value||waiting.value){e.preventDefault();e.returnValue=true}
}
function reveal(){
  const field=document.activeElement
  if(field instanceof HTMLInputElement)field.scrollIntoView({block:'center'})
}
onMounted(()=>{
  if(!route.query.records)selected.value=props.date
  window.addEventListener('beforeunload',warn)
  window.visualViewport?.addEventListener('resize',reveal)
})
onUnmounted(()=>{
  window.removeEventListener('beforeunload',warn)
  window.visualViewport?.removeEventListener('resize',reveal)
})
async function add(row:DraftRow){
  form.value.exercises.push(row)
  picker.value=false
  await nextTick()
  document.querySelector('.strength-editor section:last-of-type')?.scrollIntoView({block:'center'})
}
function remove(i:number){
  if(confirm('Убрать упражнение вместе с подходами?'))form.value.exercises.splice(i,1)
}
function up(i:number){
  const rows=form.value.exercises
  rows.splice(i-1,0,rows.splice(i,1)[0]!)
}
async function save(action:'save'|'remove'|'restore'){
  if(waiting.value)return
  waiting.value=true
  error.value=''
  try{
    const row=action==='remove'?original.value!:action==='restore'?deleted.value!:finish({...form.value,exercises:form.value.exercises.filter(e=>e.sets.length)})
    await commitStrength(action==='save'?(original.value?'edit':'create'):action,row,baseline)
    deleted.value=action==='remove'?row:undefined
    load()
  }catch(e){
    error.value=(e as Error).message
    if(planBaseline().version!==baseline.version){
      if(JSON.stringify(current.value)===JSON.stringify(original.value))baseline=planBaseline()
      else conflict.value=true
    }
  }finally{waiting.value=false}
}
</script>
<template>
  <div class="strength-editor">
    <button v-if="route.query.records" @click="$router.back()">‹  Тренировки</button>
    <RouterLink v-else to="/body/workouts" >‹ &nbsp;Тренировки</RouterLink>
    <h1>Силовая тренировка</h1>
    <StrengthWeek :date="date"/>
    <fieldset :disabled="waiting">
      <p v-if="!form.exercises.length">Добавьте упражнение из истории или создайте своё.</p>
      <StrengthRow v-for="(row,i) in form.exercises" :key="row.exerciseId" :model-value="row" @update:model-value="form.exercises[i]=$event"
        :previous="previous.get(row.exerciseId)?.row" :first="i===0" @up="up(i)" @remove="remove(i)"/>
      <button class="green" v-if="form.exercises.filter(e=>e.sets.length).length<50" @click="picker=true">+ Упражнение</button>
      <button v-if="original" class="danger" @click="confirmDelete?.showModal()">Удалить тренировку</button>
      <button v-if="deleted&&!dirty" class="green" @click="save('restore')">Восстановить тренировку</button>
    </fieldset>
    <div class="save" :class="{fixed:dirty||!!error}">
      <p v-if="error" role="alert">{{error}}</p>
      <button v-if="conflict" @click="leave()&&load()">Загрузить изменения другой вкладки</button>
      <button v-else-if="dirty && hasSets" class="green" :disabled="waiting" @click="save('save')">Сохранить тренировку</button>
      <p v-else-if="dirty">Добавьте хотя бы один подход</p>
      <p v-else-if="original" role="status">Тренировка сохранена</p>
    </div>
    <StrengthPicker v-if="picker" :options="options" :previous="previous" :used="form.exercises" @close="picker=false" @add="add"/>
    <dialog ref="confirmDelete" data-revision-guard>
      <h2>Удалить тренировку?</h2>
      <p>Запись за {{label(date)}} исчезнет из истории. Несохранённые изменения будут потеряны.</p>
      <div class="actions">
        <button @click="confirmDelete?.close()">Отмена</button>
        <button class="danger" @click="confirmDelete?.close();save('remove')">Удалить</button>
      </div>
    </dialog>
  </div>
</template>
<style scoped>
.strength-editor{padding-top:calc(12px + env(safe-area-inset-top,0px));min-width:0}
a{display:inline-flex;align-items:center;min-height:44px;color:var(--mint);font-size:14px}
h1{font-size:clamp(23px,7.3vw,31px);margin:9px 0 3px;letter-spacing:-.6px}
fieldset{border:0;margin:0;padding:0;min-width:0;display:grid;grid-template-columns:minmax(0,1fr);gap:12px}
.danger{color:#ff97af;background:#462c38}
.save.fixed{position:sticky;bottom:calc(76px + var(--inset))}
.save{background:var(--bg);padding:10px 0;text-align:center}
.save button{width:100%}
.save p{color:var(--mint)}
.save [role=alert]{color:#ff97af}
.actions{margin-top:16px}
</style>
