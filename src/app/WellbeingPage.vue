<script setup lang="ts">
import {lazy} from './chunks'
import {computed,ref,watch} from 'vue'
import {wellbeing,score,type Wellbeing} from '../modules/wellbeing'
import { selected, today, title } from './calendar'
import { shift } from '../shared/calendar'
import {entries,busy,local,commitEntry,planBaseline} from './history'
import { points, label } from '../shared/format'
import {indicators} from './wellbeing-entry'
import {useEvening,dayStatus} from './wellbeing-view'
import BodyTabs from './BodyTabs.vue'
const WellbeingEditor=lazy(()=>import('./WellbeingEditor.vue'))
import WellbeingStats from './WellbeingStats.vue'
import UiIcon from '../shared/ui/UiIcon.vue'

const ready=useEvening()
const future=computed(()=>selected.value>today.value)
const row=computed(()=>wellbeing.on(entries.value,selected.value))
const history=computed(()=>[...entries.value].sort((a,b)=>b.date.localeCompare(a.date)))
const mode=ref<'scores'|'notes'|'delete'|null>(null)
const undo=ref<Wellbeing|null>(null)
const error=ref('')
watch(local,()=>{mode.value=null;undo.value=null})
function choose(date:string){
  if(!/^([0-9]{4})-\d{2}-\d{2}$/.test(date)||date.startsWith('0000'))return
  selected.value=date
  window.scrollTo(0,0)
}
function stats(){
  document.getElementById('well-stats')?.scrollIntoView()
}
async function restore(){
  if(!undo.value)return
  try{
    await commitEntry({kind:'restore',row:undo.value},planBaseline())
    undo.value=null
  }catch(e){error.value=(e as Error).message}
}
</script>
<template>
  <div class="wellbeing-page">
    <header>
      <div class="line">
        <label>{{title}} <input type="date" min="0001-01-01" max="9999-12-31" aria-label="Дата записи" :value="selected" @change="choose(($event.target as HTMLInputElement).value)"></label>
        <button aria-label="Предыдущий день" @click="choose(shift(selected,-1))"><UiIcon name="left"/></button>
        <button aria-label="Следующий день" @click="choose(shift(selected,1))"><UiIcon name="right"/></button>
      </div>
      <BodyTabs/>
    </header>
    <section class="evening">
      <div class="line">
        <div><h2>Вечерняя запись</h2><b>{{dayStatus(row,ready)}}</b></div>
        <button :disabled="!ready" :aria-label="score(row)===null?'Оценить':'Изменить оценки'" @click="mode='scores'">{{score(row)===null?'Оценить':'Изменить'}}</button>
        <button aria-label="Динамика самочувствия" @click="stats">
          <svg width="20" height="20" viewBox="0 0 20 20" stroke="currentColor" stroke-width="1.6"><path d="M4 16V9M10 16V2M16 16V6"/></svg>
        </button>
      </div>
      <div v-for="item in indicators" :key="item.key" class="field">
        <div>{{item.name}}<span>{{item.hint}}</span></div>
        <b>{{points(row?.kind==='metrics'?row[item.key]??null:null)}} / 10</b>
      </div>
      <div class="field total"><div>{{row?.kind==='overall'?'Старая оценка':'Итог дня'}}</div><b>{{points(score(row))}} / 10</b></div>
    </section>
    <section class="observations">
      <div class="line"><h2>Симптомы и заметки</h2>
        <button aria-label="Изменить наблюдения" :disabled="future" @click="mode='notes'">Изменить</button>
      </div>
      <h3>Симптомы</h3>
      <div v-if="row?.symptoms?.length" class="chips"><span v-for="(s,i) in row.symptoms" :key="i">{{s}}</span></div>
      <span v-else>Нет записей</span>
      <template v-if="row?.notes"><h3>Заметка</h3><p>{{row.notes}}</p></template>
    </section>
    <button class="remove" v-if="row&&!future" @click="mode='delete'">Удалить запись</button>
    <WellbeingStats @choose="choose"/>
    <div class="line"><h2>История записей</h2>
      <button class="plus" :disabled="future" aria-label="Запись за выбранный день" @click="mode=ready?'scores':'notes'">+</button>
    </div>
    <span v-if="!history.length">Пока нет записей</span>
    <section class="record" v-for="entry in history" :key="entry.id">
      <button @click="choose(entry.date)">{{points(score(entry))}} / 10<b>{{label(entry.date,{day:'numeric',month:'long',year:'numeric'})}}</b></button>
      <button :disabled="entry.date>today" :aria-label="'Изменить '+entry.date" @click="choose(entry.date);mode=entry.kind==='overall'||score(entry)===null||!ready?'notes':'scores'">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 16 17 3q3-2 4 3L8 20l-5 1z M15 5l4 4"/></svg>
      </button>
    </section>
    <section v-if="undo" class="undo" role="status">
      <div class="line">Запись удалена<button :disabled="busy" @click="restore">Восстановить</button></div>
      <span v-if="error">{{error}}</span>
      <button aria-label="Закрыть уведомление" @click="undo=null">×</button>
    </section>
    <WellbeingEditor v-if="mode" :mode="mode" :available="ready" @removed="undo=$event;error=''" @close="mode=null"/>
  </div>
</template>
<style scoped>
.wellbeing-page{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;font-variant-numeric:tabular-nums}
header{position:sticky;top:0;background:var(--bg);z-index:1;padding-top:16px}
header .line{min-height:44px}
label{position:relative;display:flex;align-items:center;flex:1;min-height:44px;color:var(--mint);font-weight:650}
input{position:absolute;inset:0;opacity:0;width:100%;height:100%}
input::-webkit-calendar-picker-indicator{position:absolute;inset:0;width:100%;height:100%;cursor:pointer}
header button{background:var(--panel);color:var(--soft)}
h2,h3,p{margin:0}h2{font-size:clamp(16px,4.6vw,18px)}
.evening{background:#19312e;border-color:#34564f}
.line{gap:5px;min-height:44px}.line button{font-size:12px}
.evening .line div{flex:1}
.evening button{background:none;color:var(--mint);padding:0 6px}
b{display:block;font-size:12px;color:var(--mint);font-weight:600}
.field,.record{display:flex;align-items:center;justify-content:space-between;gap:8px}
.field{padding:10px 0;font-size:14px;font-weight:600}
.field+.field{border-top:1px solid #324443}
.field b{white-space:nowrap}
.total{padding-bottom:0}.total b{font-size:15px}
span,p{display:block;color:var(--soft);font-size:12px;font-weight:400;margin-top:4px}
.observations button{background:#222634;color:inherit;padding:0 16px}
.observations p{white-space:pre-wrap;font-size:14px}
h3{font-size:14px;margin-top:12px}
.chips{display:flex;flex-wrap:wrap;gap:5px}.chips span{background:#253836;color:var(--mint);padding:6px 10px;border-radius:10px;max-width:100%}
.remove{background:none;color:#ffacbb;justify-self:end}
.line .plus{font-size:23px;background:var(--mint);color:var(--bg)}
.record button:first-child{background:none;font-size:16px;text-align:left;color:inherit;padding:0;flex:1}
.record b{font-size:13px;margin-top:4px}
.undo{position:fixed;bottom:calc(84px + var(--inset));left:50%;transform:translateX(-50%);z-index:3;width:min(96%,400px);padding:8px 44px 8px 10px;box-shadow:0 6px 32px #000a}
.undo>button{position:absolute;top:8px;right:0;background:none}
@media(max-width:360px){section{padding:12px}.field{font-size:13px}.line{gap:2px}.evening button{padding:0 2px}.observations button{padding:0 8px}}
</style>
