<script setup lang="ts">
import {computed,onMounted,ref,watch} from 'vue'
import {chartData,names,series,windows,type Kind} from './home-view'
import {exercises} from './history'
import { label } from '../shared/format'

const props=defineProps<{date:string,kind:Kind}>()
defineEmits<{close:[]}>()
const dialog=ref<HTMLDialogElement>()
onMounted(()=>dialog.value?.showModal())
const labels=[...windows.map(n=>n+' дней'),'Вся история']
const scale=ref(0),index=ref(0)
const points=computed(()=>series(exercises.value,props.kind,props.date))
const plot=computed(()=>chartData(points.value,props.date,scale.value))
watch(plot,p=>index.value=Math.max(0,p.bars.length-1),{immediate:true})
const active=computed(()=>plot.value.bars[index.value])
const ticks=computed(()=>{
  const result:typeof plot.value.bars=[]
  for(const b of plot.value.bars){
    if(b.x-(result.at(-1)?.x??-100)>=55)result.push(b)
  }
  return result
})
function pick(event:MouseEvent){
  const rect=(event.currentTarget as SVGSVGElement).getBoundingClientRect()
  const x=(event.clientX-rect.left)*330/rect.width
  const bars=plot.value.bars
  index.value=bars.reduce((best,b,i)=>Math.abs(b.x-x)<Math.abs(bars[best]!.x-x)?i:best,0)
}
function short(date:string){return date.slice(5).split('-').reverse().join('.')}
function stamp(date:string){return short(date)+'.'+date.slice(0,4)}
</script>
<template>
  <dialog ref="dialog" data-revision-guard :aria-label="'График · '+names[kind]" @close="$emit('close')">
    <div class="line">
      <div><h2>{{names[kind]}}</h2><p>Повторы по дням</p></div>
      <button aria-label="Закрыть" @click="dialog?.close()">×</button>
    </div>
    <div class="line readout">
      <b aria-live="polite">{{active?label(active.date,{day:'numeric',month:'short',year:plot.days>365?'numeric':undefined})+' · '+active.reps+' повт.':'Нет записей'}}</b>
      <span>{{stamp(plot.start)}} – {{stamp(date)}}</span>
    </div>
    <svg v-if="active" viewBox="0 0 330 180" tabindex="0" role="slider" aria-label="Повторы по дням"
      :aria-valuemin="1" :aria-valuemax="plot.bars.length" :aria-valuenow="index+1" :aria-valuetext="stamp(active.date)+' · '+active.reps"
      @keydown.left.prevent="index=Math.max(0,index-1)" @keydown.right.prevent="index=Math.min(plot.bars.length-1,index+1)" @click="pick">
      <path d="M45 21H315M45 83H315M45 146H315" stroke="#303947"/>
      <text x="40" y="25" text-anchor="end" :textLength="plot.peak>99999?36:undefined" lengthAdjust="spacingAndGlyphs">{{plot.peak}}</text>
      <text x="30" y="151">0</text>
      <path :d="plot.path" fill="#395e57"/>
      <rect :x="active.x-plot.width/2" :y="146-active.height" :width="plot.width" :height="active.height" rx="2" fill="var(--mint)"/>
      <text v-for="b in ticks" :key="b.date" :x="Math.min(305,b.x)" y="165" text-anchor="middle">{{plot.days>365?b.date.slice(0,7):short(b.date)}}</text>
    </svg>
    <div v-else class="blank">{{points.length?'В этом периоде нет подходов':'Пока нет подходов'}}</div>
    <div v-if="active && plot.days>270" class="browse"><button aria-label="Предыдущая запись" :disabled="!index" @click="index--">‹</button><span>{{index+1}} из {{plot.bars.length}}</span><button aria-label="Следующая запись" :disabled="index===plot.bars.length-1" @click="index++">›</button></div>
    <label>Масштаб по датам <b>{{labels[scale]}}</b>
      <input v-model.number="scale" type="range" min="0" :max="windows.length" aria-label="Масштаб по датам" :aria-valuetext="labels[scale]" :disabled="!points.length">
    </label>
    <div class="legend"><span v-for="n in windows" :key="n">{{n}}</span><span>Все</span></div>
    <p><template v-if="plot.days>270">Показаны пики. Стрелками можно выбрать точный день.</template><template v-else>Пустой день — без записи.</template> Нажми на столбик, чтобы увидеть число повторов.</p>
  </dialog>
</template>
<style scoped>
dialog{width:min(95%,370px);max-width:95vw;padding:19px 19px 38px;max-height:88dvh}
h2{font-size:24px}
button{background:#202532;color:inherit}
p,span{font-size:11px;color:var(--soft)}
span{text-align:right}
b{color:var(--mint);font-size:13px}
svg,.blank{display:block;background:#0f1218;border-radius:14px;width:100%;cursor:pointer}
.blank{display:grid;place-items:center;height:160px;color:var(--soft);font-size:13px}
text{fill:var(--soft);font-size:10px}
label{display:block;margin-top:16px;font-size:13px;font-weight:650}
input{width:100%;margin:3px 0;appearance:none;height:40px;accent-color:var(--mint);background:linear-gradient(#385550,#385550) center/100% 5px no-repeat}
input::-webkit-slider-thumb{appearance:none;width:15px;height:15px;border-radius:50%;background:var(--mint)}
label b{float:right}
.legend{display:flex;justify-content:space-between;margin-bottom:14px}
.browse{display:flex;align-items:center;justify-content:space-between;margin-top:6px}
</style>
