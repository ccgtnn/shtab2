<script setup lang="ts">
import {computed,onMounted,reactive,ref} from 'vue'
import {score,wellbeing,type Wellbeing} from '../modules/wellbeing'
import { selected } from './calendar'
import {busy,entries,commitEntry,planBaseline} from './history'
import { label, points } from '../shared/format'
import {indicators,symptomsOf} from './wellbeing-entry'

const props=defineProps<{mode:'scores'|'notes'|'delete',available:boolean}>()
const emit=defineEmits<{close:[],removed:[row:Wellbeing]}>()
const date=selected.value
const initial=wellbeing.on(entries.value,date)
const baseline=planBaseline()
const id=initial?.id??crypto.randomUUID()
const old=initial?.kind==='metrics'?initial:null
const ratings=reactive({mood:old?.mood??null,energy:old?.energy??null,
  physical:old?.physical??null,effectiveness:old?.effectiveness??null})
const dialog=ref<HTMLDialogElement>()
const converted=ref(false)
const notes=ref(initial?.notes??'')
const symptoms=ref(symptomsOf(initial?.symptoms??[]))
const custom=ref('')
const error=ref('')
const pending=computed(()=>symptomsOf([...symptoms.value,custom.value]))
const draft=computed<Wellbeing>(()=>{
  const base={id,date,notes:notes.value,symptoms:pending.value}
  return initial?.kind==='overall'&&!converted.value
    ? {...base,kind:'overall',rating:initial.rating}
    : {...base,kind:'metrics',...ratings}
})
const empty=computed(()=>score(draft.value)===null&&!notes.value.trim()&&!pending.value.length)
const locked=computed(()=>props.mode==='scores'&&(!props.available||draft.value.kind==='overall'||
  (converted.value&&score(draft.value)===null)))
function add(){
  symptoms.value=pending.value
  custom.value=''
}
function set(key:typeof indicators[number]['key'],event:Event){
  ratings[key]=Number((event.target as HTMLInputElement).value)
}
onMounted(()=>dialog.value?.showModal())
async function save(){
  if(busy.value)return
  try{
    if(props.mode==='delete'&&initial){
      await commitEntry({kind:'remove',id},baseline)
      emit('removed',initial)
    }else{
      if(locked.value||empty.value)return
      await commitEntry({kind:'save',row:draft.value,convert:converted.value},baseline)
    }
    dialog.value?.close()
  }catch(e){error.value=(e as Error).message}
}
</script>

<template>
  <dialog ref="dialog" data-revision-guard aria-labelledby="well-heading" @close="emit('close')" @cancel="busy&&$event.preventDefault()">
    <form @submit.prevent="save">
      <header>
        <span>{{label(date,{day:'numeric',month:'long',year:'numeric'})}}</span>
        <h2 id="well-heading">{{mode==='delete'?'Удалить запись?':mode==='notes'?'Симптомы и заметки':'Вечерняя оценка'}}</h2>
      </header>
      <p v-if="mode==='delete'">Будут удалены все оценки, симптомы и заметки за день.</p>
      <template v-else-if="mode==='scores'">
        <section v-if="draft.kind==='overall'">
          <b>Общая оценка {{points(draft.rating)}} / 10</b>
          <p>После сохранения подробные показатели заменят старую оценку. Вернуть её будет нельзя. Заметка и симптомы сохранятся.</p>
          <button type="button" @click="converted=true">Перейти к подробной оценке</button>
        </section>
        <template v-else>
          <div class="total">Итог дня <b>{{points(score(draft))}} / 10</b></div>
          <section class="sliders">
            <div class="metric-row" v-for="item in indicators" :key="item.key">
              <div class="top">
                <label :for="item.key">{{item.name}}</label>
                <b>{{points(ratings[item.key])}} / 10</b>
                <button :aria-label="'Убрать оценку '+item.name" :disabled="ratings[item.key]===null" type="button" @click="ratings[item.key]=null">×</button>
              </div>
              <input :id="item.key" type="range" min="0" max="10" step="1" :value="ratings[item.key]??0"
                :class="{unset:ratings[item.key]===null}" :style="{'--fill':(ratings[item.key]??0)*10+'%'}" :aria-valuetext="ratings[item.key]===null?'Без оценки':points(ratings[item.key])"
                @input="set(item.key,$event)" @click="$event.detail && set(item.key,$event)"
                @keydown.home.prevent="ratings[item.key]=0">
            </div>
          </section>
          <span v-if="!available">Оценки доступны с 19:00.</span>
        </template>
      </template>
      <template v-else>
        <section>
          <h3>Симптомы</h3>
          <div class="chips">
            <button v-for="(item,i) in symptoms" :key="item" type="button" :aria-label="'Убрать симптом '+item" @click="symptoms.splice(i,1)">{{item}} ×</button>
          </div>
          <div class="add"><input aria-label="Свой симптом" v-model="custom" placeholder="Свой симптом" @keydown.enter.prevent="add">
            <button type="button" aria-label="Добавить симптом" :disabled="!custom.trim()" @click="add">+</button></div>
        </section>
        <section>
          <label for="well-note">Заметка</label>
          <textarea id="well-note" rows="5" placeholder="Что заметили за день?" v-model="notes"/>
          <button v-if="notes" type="button" @click="notes=''">Очистить заметку</button>
        </section>
      </template>
      <span v-if="empty&&initial&&mode!=='delete'">Пустая запись не сохраняется. Для полной очистки удалите запись за день.</span>
      <span v-if="error" role="alert">{{error}}</span>
      <div class="buttons">
        <button type="button" :disabled="busy" @click="dialog?.close()">Отмена</button>
        <button class="submit" :disabled="busy||(mode!=='delete'&&(locked||empty))">{{mode==='delete'?'Да, удалить':'Сохранить'}}</button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
dialog{width:min(100%,390px);max-height:94dvh;overflow:auto;border:0;background:#101219;padding:20px;overscroll-behavior:contain}
form{gap:12px;grid-template-columns:minmax(0,1fr)}
h2{font-size:23px;margin:4px 0 0}h3{font-size:15px;margin:0 0 8px}
section{padding:14px;min-width:0}
span,p{color:var(--soft);font-size:13px}
.top,.total,.add,.chips,.buttons{display:flex;align-items:center;gap:8px}
.total{background:#19312e;padding:14px;border-radius:14px}
b{color:var(--mint);margin-left:auto}
label{font-weight:600;font-size:14px}
button{background:#222634}
.top button,.add button{font-size:21px;padding:0}
.top button{background:none}
.metric-row+.metric-row{border-top:1px solid var(--edge)}
input[type=range]{appearance:none;background:transparent;border:0;height:44px;padding:0;margin:0;accent-color:var(--mint);touch-action:pan-y}
input[type=range]::-webkit-slider-runnable-track{height:6px;border-radius:5px;background:linear-gradient(to right,var(--mint) var(--fill),#424d60 var(--fill))}
input[type=range]::-webkit-slider-thumb{appearance:none;width:24px;height:24px;margin-top:-9px;border-radius:50%;background:var(--mint)}
input.unset::-webkit-slider-thumb{opacity:0}
input.unset::-moz-range-thumb{opacity:0}
.add input,textarea{margin:0;min-width:0;background:#222634;border:1px solid var(--edge);border-radius:12px;font-size:16px;padding:11px;color:white;width:100%}
textarea{display:block;margin:10px 0;resize:vertical;font-family:inherit}
.chips{flex-wrap:wrap;margin-bottom:10px}
.chips button{max-width:100%;overflow-wrap:anywhere;background:#19312e;color:var(--mint)}
.buttons{position:sticky;bottom:-20px;padding:10px 0 16px;background:#101219}
.buttons button{flex:1}.buttons .submit{background:var(--mint);color:var(--bg);flex:2}
[role=alert]{color:#ffa5ad}
@media(max-width:350px){dialog{padding:12px}.sliders{padding:8px}.top{gap:2px}.buttons{bottom:-12px}}
</style>
