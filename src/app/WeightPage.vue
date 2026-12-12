<script setup lang="ts">
import {computed,ref,watch} from 'vue'
import {historyWithChanges,type Weight} from '../modules/weight'
import {selected,shift,title,today} from './demo'
import {busy,commitWeight,local,measurements,planBaseline} from './history'
import {label} from './sleep-view'
import {deltaText,kilograms} from './weight-view'
import BodyTabs from './BodyTabs.vue'
import WeightEditor from './WeightEditor.vue'
import WeightChart from './WeightChart.vue'
import UiIcon from '../shared/ui/UiIcon.vue'

const period=ref<7|30>(30)
const all=ref(false)
const end=computed(()=>all.value||selected.value>today.value?today.value:selected.value)
const records=computed(()=>historyWithChanges(measurements.value).filter(item=>item.row.date<=end.value))
const latest=computed(()=>records.value[0])
const editing=ref<Weight|null|undefined>()
const undo=ref<Weight|null>(null)
const error=ref('')
function choose(date:string){
  if(date.length!==10||date.startsWith('0000'))return
  selected.value=date
  all.value=false
  window.scrollTo(0,0)
}
function showAll(value:boolean){
  all.value=value
  window.scrollTo(0,0)
}
function saved(date:string){
  if(!all.value && date>selected.value)selected.value=date
}
function removed(row:Weight){
  undo.value=row
  error.value=''
}
async function restore(){
  if(!undo.value)return
  try{
    await commitWeight({kind:'restore',row:undo.value},planBaseline())
    undo.value=null
  }catch(e){error.value=(e as Error).message}
}
function stamp(date:string){
  return label(date,{day:'numeric',month:'long',year:all.value||date.slice(0,4)!==today.value.slice(0,4)?'numeric':undefined})
}
watch(local,()=>{undo.value=null;editing.value=undefined})
</script>
<template>
  <div class="weight-page">
    <header>
      <div v-if="all" class="line">
        <button class="back-weight" @click="showAll(false)">‹ К весу</button>
        <b>Все измерения</b>
      </div>
      <div v-else class="line">
        <label>{{title}}<input aria-label="Дата просмотра" type="date" :value="selected" min="0001-01-01" :max="today" @change="choose(($event.target as HTMLInputElement).value)"></label>
        <button aria-label="Предыдущий день" @click="choose(shift(selected,-1))"><UiIcon name="left"/></button>
        <button aria-label="Следующий день" :disabled="selected>=today" @click="choose(shift(selected,1))"><UiIcon name="right"/></button>
      </div>
      <BodyTabs/>
    </header>
    <section v-if="!all" class="latest">
      <div class="line">
        <strong>{{latest?kilograms(latest.row.grams)+' кг':'—'}}</strong>
        <div class="comparison" v-if="latest&&latest.delta!==null">
          <b>{{deltaText(latest.delta)}}</b><span>к предыдущему</span>
        </div>
      </div>
      <div class="line">
        <div><span>Последнее измерение</span>{{latest?stamp(latest.row.date):'Нет записей'}}</div>
        <button class="mint" @click="editing=null">+ Записать вес</button>
      </div>
    </section>
    <WeightChart :end="end" :period="all?'all':period" @period="period=$event"/>
    <section class="records" :class="{full:all}">
      <div class="line heading">
        <h2>{{all?'История измерений':'Последние измерения'}}</h2>
        <button v-if="all" aria-label="Записать вес" class="plus" @click="editing=null">+</button>
      </div>
      <p v-if="!records.length">Здесь появятся ваши измерения.</p>
      <div class="measurement" v-for="{row,delta} in all?records:records.slice(0,4)" :key="row.id">
        <time :datetime="row.date">{{stamp(row.date)}}</time>
        <div>{{kilograms(row.grams)}} кг<span :aria-label="'Изменение '+deltaText(delta)">{{deltaText(delta)}}</span></div>
        <button :aria-label="'Изменить '+row.date" @click="editing=row">
          <svg v-if="all" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 16 17 3q3-2 4 3L8 20l-5 1z M15 5l4 4"/></svg>
          <template v-else>Изменить</template>
        </button>
      </div>
      <button class="more" v-if="!all" @click="showAll(true)">Вся история</button>
    </section>
    <section v-if="undo" class="undo" role="status">
      <div class="line">Измерение удалено<button :disabled="busy" @click="restore">Восстановить</button>
        <button aria-label="Закрыть уведомление" @click="undo=null">×</button>
      </div>
      <span v-if="error">{{error}}</span>
    </section>
    <WeightEditor v-if="editing!==undefined" :initial="editing" :day="end" @close="editing=undefined"
      @removed="removed" @saved="saved"/>
  </div>
</template>
<style scoped>
.weight-page{display:grid;grid-template-columns:minmax(0,1fr);gap:13px;font-variant-numeric:tabular-nums}
header{position:sticky;top:0;background:var(--bg);z-index:1;padding-top:16px}
.line{min-height:44px;gap:6px}
header label{position:relative;flex:1;display:flex;align-items:center;min-height:44px;color:var(--mint);font-weight:650}
header input{position:absolute;inset:0;width:100%;height:100%;opacity:0}
input::-webkit-calendar-picker-indicator{position:absolute;inset:0;width:100%;height:100%;cursor:pointer}
button{background:#222634;color:inherit;font-size:12px}
header button{background:var(--panel);color:var(--soft)}
header .back-weight{color:var(--purple);background:#222634;padding:0 18px}
b{color:var(--mint);font-size:14px;font-weight:600}
.latest{padding-block:14px}
.latest .line+.line{margin-top:14px;font-size:14px}
strong{font-size:clamp(26px,8.7vw,34px);line-height:1.15}
.comparison{text-align:right;flex-shrink:0}
span,p{display:block;color:var(--soft);font-size:12px;font-weight:400;margin:2px 0}
.mint,.more{color:var(--mint);background:#19312e}
.latest button{min-width:41%}
.records{scroll-margin-top:168px}
.heading{min-height:22px;margin-bottom:12px}
h2{font-size:17px}
.measurement{display:grid;grid-template-columns:1.2fr 1fr 27%;align-items:center;gap:6px;font-size:14px;font-weight:600}
time{color:var(--soft);font-size:13px;font-weight:400}
.measurement+.measurement,.more{margin-top:12px}
.measurement button{padding-inline:4px}
.more{width:100%}
.full{background:none;border:none;padding:0}
.full .measurement{display:flex;flex-wrap:wrap;position:relative;border:1px solid var(--edge);border-radius:18px;background:var(--panel);padding:14px 72px 14px 16px}
.full time{order:1;width:100%;color:var(--mint)}
.full .measurement div{display:flex;align-items:center;gap:14px;font-size:16px}
.full .measurement button{position:absolute;right:14px;top:50%;transform:translateY(-50%);background:#2a2440;color:var(--purple)}
.full h2{font-size:21px}
.plus{font-size:22px;background:var(--mint);color:var(--bg)}
.undo{position:fixed;bottom:calc(86px + var(--inset));left:50%;transform:translateX(-50%);width:min(96%,400px);box-shadow:0 6px 32px #000a;z-index:3;padding:10px;font-size:14px}
.undo button:last-child{padding:0;background:none;font-size:18px}
@media(max-width:360px){.records:not(.full),.latest{padding-inline:12px}time,.measurement button,.latest span{font-size:11px}.measurement{font-size:13px}}
</style>
