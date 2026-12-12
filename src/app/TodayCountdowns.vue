<script setup lang="ts">
import {computed,onUnmounted,ref,watch} from 'vue'
import {activeEvents,palette,remaining} from '../modules/countdowns'
import UiIcon from '../shared/ui/UiIcon.vue'
import {countdowns} from './history'
import {displayDate,fields} from './countdown-view'
import CountdownEditor from './CountdownEditor.vue'

const editor=ref<InstanceType<typeof CountdownEditor>>()
const archive=ref<HTMLDialogElement>()
const archived=computed(()=>countdowns.value.filter(e=>e.archived))
const active=computed(()=>activeEvents(countdowns.value).map(event=>{
  const {date,time}=fields(event.target,event.zone)
  return {event,date:displayDate(date),time}
}))
const now=ref(Date.now())
const units=['дн','ч','мин','сек']
let handle:number|undefined
function stop(){window.clearTimeout(handle)}
function refresh(){
  stop()
  if(document.hidden)return
  now.value=Date.now()
  if((active.value.at(-1)?.event.target??-Infinity)>now.value)
    handle=window.setTimeout(refresh,1000-now.value%1000)
}
watch(active,refresh,{immediate:true})
document.addEventListener('visibilitychange',refresh)
window.addEventListener('pageshow',refresh)
window.addEventListener('focus',refresh)
onUnmounted(()=>{
  stop()
  document.removeEventListener('visibilitychange',refresh)
  window.removeEventListener('pageshow',refresh)
  window.removeEventListener('focus',refresh)
})
</script>
<template>
  <div class="countdowns">
    <div class="count-head">
      <h2>Таймеры</h2>
      <button v-if="archived.length" @click="archive?.showModal()">Архив</button>
      <button aria-label="Создать таймер" @click="editor?.open()">{{active.length?'+':'+ Таймер'}}</button>
    </div>
    <article v-for="{event,date,time} in active" :key="event.id">
      <div class="count-top">
        <div><span>{{event.title}}</span><div class="stamp">{{date}}<span>·</span>{{time}}</div></div>
        <button class="count-edit" :aria-label="'Изменить таймер '+event.title" @click="editor?.open(event)"><UiIcon name="pencil"/></button>
      </div>
      <div v-if="event.target>now" class="count-grid" :style="{color:palette[event.color]}">
        <div v-for="(value,i) in remaining(event.target,now)" :key="i" :class="{wide:value>=1000,huge:value>=100000}">
          <b>{{value}}</b><span>{{units[i]}}</span>
        </div>
      </div>
      <div v-else class="arrived" :style="{color:palette[event.color]}">Событие наступило</div>
    </article>
    <dialog ref="archive" data-revision-guard aria-label="Архив таймеров">
      <h2>Архив таймеров</h2>
      <button v-for="e in archived" :key="e.id" @click="archive?.close();editor?.open(e)">{{e.title}} · {{fields(e.target,e.zone).date}}</button>
      <button @click="archive?.close()">Закрыть</button>
    </dialog>
    <CountdownEditor ref="editor"/>
  </div>
</template>
<style scoped>
.countdowns{display:grid;gap:10px;grid-template-columns:minmax(0,1fr);--muted:#adb5c7}
.count-head,.count-top,.stamp,.count-grid div{display:flex;align-items:center}
.count-head h2{margin:0 auto 0 0;line-height:22px}
.count-head button{margin:-11px 0;background:none;padding:0 6px}
article{border:1px solid var(--edge);background:var(--panel);border-radius:18px;padding:14px 16px;display:grid;gap:13px;grid-template-columns:minmax(0,1fr)}
.count-top{justify-content:space-between;gap:8px;font:600 17px/21px Inter}
.stamp{color:var(--muted);gap:6px;font:600 13px/16px Inter;margin-top:5px;flex-wrap:wrap}
.count-edit{padding:0;background:#29243e;flex:none}
.count-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.count-grid div,.arrived{background:#202532;border-radius:12px;height:48px;justify-content:center;gap:4px}
.count-grid div{font:600 11px/13px Inter;color:inherit;white-space:nowrap}
.count-grid span{color:var(--muted)}
.count-grid b{font:700 20px/24px Inter}
.count-grid .wide{flex-direction:column;gap:0}
.count-grid .wide b{font-size:16px}
.count-grid .huge b{font-size:12px}
.arrived{display:grid;place-items:center}
dialog button{display:block;width:100%;margin-top:8px}
@media(max-width:360px){.count-grid b{font-size:17px}.count-grid .huge b{font-size:10px}}
</style>
