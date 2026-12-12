<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import type {Action,Entry} from '../modules/ocd'
import UiIcon from '../shared/ui/UiIcon.vue'
import {busy,commitOcd,local,planBaseline,ratings} from './history'
import { selected, today } from './calendar'
import { shift } from '../shared/calendar'
import { label } from '../shared/format'
import {currentRating,tint} from './ocd-view'

const props=defineProps<{managed?:boolean,quick?:boolean}>()
const emit=defineEmits<{close:[]}>()
const score=ref(0),dirty=ref(false),pending=ref(false),error=ref('')
const removed=ref<Entry>()
const style=computed(()=>({...tint(score.value),'--fill':score.value+'%'}))
let base=planBaseline(),id:string,mutation:string
function reset(){
  base=planBaseline()
  score.value=currentRating.value?.score??0
  id=currentRating.value?.id??crypto.randomUUID()
  mutation=crypto.randomUUID()
  dirty.value=false
  error.value=''
}
watch([selected,local],()=>{
  removed.value=undefined
  reset()
},{immediate:true})
watch(ratings,()=>{if(!dirty.value&&!pending.value)reset()})
function choose(date:string){
  if(!pending.value&&date.length===10&&date>='0001-01-30'&&date<=today.value)selected.value=date
}
function change(value:number){
  score.value=value
  dirty.value=true
}
async function submit(kind:Action['kind']){
  if(pending.value||busy.value||selected.value>today.value)return
  const date=selected.value,existing=currentRating.value
  if(kind==='save'&&existing?.score===score.value&&!dirty.value){
    if(props.quick)emit('close')
    return
  }
  if(kind==='restore'&&!removed.value||kind==='remove'&&!existing)return
  const action:Action=kind==='remove'?{kind,id}:kind==='restore'?{kind,row:removed.value!}:{kind,row:{id,date,score:score.value}}
  pending.value=true
  try{
    await commitOcd(action,base,mutation)
    if(date!==selected.value)return
    removed.value=kind==='remove'?existing??undefined:undefined
    reset()
    if(props.quick&&kind==='save')emit('close')
  }catch(e){
    if(date!==selected.value)return
    error.value=e instanceof Error?e.message:'Не удалось сохранить.'
    dirty.value=true
    base=planBaseline()
    id=currentRating.value?.id??crypto.randomUUID()
    mutation=crypto.randomUUID()
  }finally{pending.value=false}
}
defineExpose({dirty})
function confirmRemoval(){return window.confirm('Удалить запись?')}
</script>
<template>
  <form :class="{card:!quick}" :style="style" @submit.prevent="submit('save')">
    <div class="date">
      <button type="button" aria-label="Предыдущий день" :disabled="pending||selected<='0001-01-30'" @click="choose(shift(selected,-1))"><UiIcon name="left"/></button>
      <label class="calendar">{{selected===today?'Сегодня, ':''}}{{label(selected)}}
        <input type="date" aria-label="Дата оценки" min="0001-01-30" :max="today" :value="selected" :disabled="pending" @change="choose(($event.target as HTMLInputElement).value)">
      </label>
      <button type="button" aria-label="Следующий день" :disabled="pending||selected>=today" @click="choose(shift(selected,1))"><UiIcon name="right"/></button>
    </div>
    <div class="line"><b>Уровень ОКР</b><strong>{{score}} / 100</strong></div>
    <div class="control">
      <button type="button" aria-label="Уменьшить" :disabled="pending||score===0" @click="change(score-1)">−</button>
      <input type="range" aria-label="Уровень ОКР" min="0" max="100" step="1" :value="score" :disabled="pending" @input="change(($event.target as HTMLInputElement).valueAsNumber)">
      <button type="button" aria-label="Увеличить" :disabled="pending||score===100" @click="change(score+1)">+</button>
    </div>
    <div class="ends"><span>0 · нет проявлений</span><span>100 · максимально выражены, много повторений</span></div>
    <div class="actions">
      <button v-if="quick" type="button" :disabled="pending" @click="emit('close')">Отмена</button>
      <button class="green" :disabled="pending||busy">Сохранить</button>
    </div>
  </form>
  <div class="line">
    <p class="ocd-status" aria-live="polite">{{currentRating?'Сохранено · '+currentRating.score+' / 100':'Нет отметки'}}</p>
    <button v-if="currentRating" class="remove" :disabled="pending||busy" @click="(!managed || confirmRemoval()) && submit('remove')">Удалить</button>
    <button v-else-if="removed" class="green" :disabled="pending||busy" @click="submit('restore')">Восстановить</button>
  </div>
  <p v-if="error" role="alert">{{error}}</p>
</template>
<style scoped>
form{--red:color-mix(in srgb,#ff315a var(--intensity),#f38d9d);grid-template-columns:minmax(0,1fr);gap:12px}
.date,.control,.ends{display:flex;align-items:center;gap:7px}
.date button,.control button,.calendar{background:#212634;color:white;padding:0}
.calendar{flex:1;font-size:13px;text-align:center}
strong{font-size:clamp(21px,6.3vw,26px);color:var(--red)}
form.card{gap:11px}
form.card .control button,form.card .date button{color:var(--mint);background:#19312e}
.control button{font-size:21px}
input[type=range]{border:0;padding:0;flex:1;min-width:0;height:44px;appearance:none;margin:0;cursor:pointer;background:linear-gradient(to right,var(--red) var(--fill),#303647 var(--fill)) center / 100% 6px no-repeat}
input::-webkit-slider-thumb{appearance:none;background:var(--red);width:21px;height:21px;border-radius:50%}
input::-moz-range-thumb{background:var(--red);width:21px;height:21px;border:0;border-radius:50%}
.ends{align-items:start;justify-content:space-between;font-size:12px;color:var(--soft)}
.ends span:last-child{max-width:58%;text-align:right}
.remove{background:none;color:var(--soft);font-size:13px}
[role=alert]{color:#ffb9bf}
</style>
