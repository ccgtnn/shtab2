<script setup lang="ts">
import {computed} from 'vue'
import {progress} from './medicine-view'
import {plan,nights} from './history'
import {habitOverview} from './today-habits'
import {sleep,duration as sleepMinutes} from '../modules/sleep'
import { duration } from '../shared/format'
import {selected} from './calendar'
const complete=computed(()=>plan.value.filter(t=>t.row.completed).length)
const rings=computed(()=>{
  const n=plan.value.length
  const {done,total}=habitOverview.value
  const minutes=sleepMinutes(sleep.on(nights.value,selected.value))
  const {taken,planned}=progress.value
  return [
    ['сон',minutes===null?'—':duration(minutes),(minutes??0)/480,'#78b5f6','sleep'],
    ['дела',complete.value+'/'+n,complete.value/(n||1),'#f9d365','activity'],
    ['трекеры',done+'/'+total,done/(total||1),'#bf97ff','habits'],
    ['таблетки',planned?taken+'/'+planned:'—',taken/(planned||1),'#62d7a5','medicine']
  ] as const
})
</script>
<template>
  <section class="rings">
    <RouterLink v-for="[label,value,progress,color,target] in rings" :key="label" :to="{name:target}">
      <svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true">
        <circle cx="32" cy="32" r="28" stroke="#353b4a"/>
        <circle v-if="progress>0" class="arc" cx="32" cy="32" r="28" :stroke="color"
          stroke-linecap="round" transform="rotate(-90 32 32)" pathLength="1"
          :stroke-dasharray="progress>=1?undefined:progress+' 1'"/>
      </svg>
      <b :class="{sleep:target==='sleep',wide:value.length>5}">{{value}}</b>
      {{label}}
    </RouterLink>
  </section>
</template>
<style scoped>
.rings{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));padding:22px 9px 22px 11px}
a{display:grid;grid-template-columns:100%;justify-items:center;grid-template-rows:64px auto;gap:11px;font:600 14px/17px Inter,sans-serif;color:#adb5c7}
svg,b{grid-area:1/1;align-self:center}
svg{stroke-width:5;fill:none}
b{color:#f4f5fa;font-size:16px;font-weight:700;line-height:24px}
.sleep{font-size:14px}
.wide{font-size:11px;line-height:12px;text-align:center;max-width:48px;overflow-wrap:anywhere}
@media(max-width:374px){a{font-size:12px}.rings{padding-inline:5px}}
</style>
