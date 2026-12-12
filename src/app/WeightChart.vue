<script setup lang="ts">
import {computed} from 'vue'
import {trend,type WeightPeriod} from '../modules/weight'
import {measurements} from './history'
import { label } from '../shared/format'
import {deltaText,kilograms} from './weight-view'

const props=defineProps<{end:string,period:WeightPeriod}>()
defineEmits<{period:[value:7|30]}>()
const data=computed(()=>trend(measurements.value,props.end,props.period))
const plot=computed(()=>{
  const {points}=data.value
  if(!points.length)return null
  let min=points[0]!.row.grams, max=min
  for(const {row} of points){
    min=Math.min(min,row.grams)
    max=Math.max(max,row.grams)
  }
  // Две равные секции с шагом 1, 2 или 5 единиц выбранного порядка.
  const extent=max-min
  const base=10**Math.floor(Math.log10(Math.max(1,extent/2)))
  const lower=(step:number)=>min-min%step
  // 20 × base покрывает весь размах и оставляет ещё один шаг на сдвиг нижней границы.
  const step=extent===0?100:([1,2,5,10].map(n=>n*base)
    .find(n=>max-lower(n)<=2*n) ?? 20*base)
  const low=extent===0?Math.max(0,min-step):lower(step)
  const labels=[low+2*step,low+step,low].map(kilograms)
  const left=Math.max(33,...labels.map(t=>t.length*6+9))
  const xy=points.map(({row,position})=>({
    x:left+position*(307-left),y:148-(row.grams-low)/step*70,row,
  }))
  return {labels,left,xy,line:xy.map(p=>p.x+','+p.y).join(' ')}
})
function axis(date:string){
  return label(date,{day:'numeric',month:'short',year:data.value.start.slice(0,4)!==props.end.slice(0,4)?'numeric':undefined})
}
</script>
<template>
  <section class="graph">
    <div class="line">
      <h2>Динамика</h2>
      <span v-if="period==='all'">Всё время</span>
      <template v-else>
        <button v-for="n in ([7,30] as const)" :key="n" :aria-pressed="period===n" @click="$emit('period',n)">{{n}} дней</button>
      </template>
    </div>
    <svg v-if="plot" viewBox="0 0 318 175" role="img" :aria-label="'Вес в кг. Измерений за период — '+plot.xy.length">
      <g v-for="(tick,i) in plot.labels" :key="i">
        <text x="0" :y="12+i*70">{{tick}}</text>
        <line :x1="plot.left" x2="307" :y1="8+i*70" :y2="8+i*70" stroke="#303747"/>
      </g>
      <polyline v-if="plot.xy.length>1" :points="plot.line" fill="none" stroke="#83bfff" stroke-width="2" stroke-linejoin="round"/>
      <circle v-for="p in plot.xy" :key="p.row.id" :cx="p.x" :cy="p.y" :r="plot.xy.length===1?4:2.6" fill="#83bfff">
        <title>{{p.row.date}} · {{kilograms(p.row.grams)}} кг</title>
      </circle>
      <text v-if="data.start!==data.end" :x="plot.left" y="170">{{axis(data.start)}}</text>
      <text x="307" y="170" text-anchor="end">{{axis(data.end)}}</text>
    </svg>
    <p v-else>Нет измерений за этот период</p>
    <div class="figures">
      <span>Средний вес<b>{{data.average===null?'—':kilograms(data.average)+' кг'}}</b></span>
      <span>За период<b>{{deltaText(data.delta)}}</b></span>
    </div>
  </section>
</template>
<style scoped>
.graph{scroll-margin-top:168px}
h2{flex:1;font-size:17px}
.line{gap:6px;min-height:44px}
button{background:#222634;color:inherit;font-size:12px;width:23%;min-width:0;padding:0}
button[aria-pressed=true]{outline:1px solid var(--mint);outline-offset:-1px}
svg{display:block;width:100%;margin:12px 0;font-size:11px;fill:var(--soft);font-variant-numeric:tabular-nums}
p{color:var(--soft);font-size:14px;text-align:center;padding:24px 0}
.figures{display:grid;grid-template-columns:1fr 1fr;gap:8px;border-top:1px solid var(--edge);padding-top:10px}
span{color:var(--soft);font-size:12px}
b{display:block;color:#f4f5fa;font-size:15px;margin-top:3px}
</style>
