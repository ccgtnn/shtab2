<script setup lang="ts">
import {computed,nextTick,onUnmounted,ref,shallowRef,watch} from 'vue'
import {resolveClock} from '../shared/wall-time'
import {palette,type Countdown,type Command} from '../modules/countdowns'
import {fields,displayDate} from './countdown-view'
import {local,commitCountdown,countdowns,planBaseline} from './history'

const props=defineProps<{managed?:boolean}>()
const deviceZone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone
const visible=ref(false)
const dialog=ref<HTMLDialogElement>()
const event=shallowRef<Countdown>()
const stale=ref(false)
const latest=computed(()=>countdowns.value.find(row=>row.id===event.value?.id))
const title=ref(''),date=ref(''),time=ref(''),zone=ref('')
const color=ref<Countdown['color']>('purple')
const error=ref(''),pending=ref(false),confirming=ref(false)
const choice=ref<number>()
let base:ReturnType<typeof planBaseline>
let id:string
const matches=computed(()=>{
  try{return resolveClock(date.value,time.value,zone.value)}
  catch{return []}
})
watch(matches,list=>{
  error.value=""
  choice.value=list.length===1?list[0]:list.find(ms=>ms===event.value?.target)
},{flush:'sync'})
function fitKeyboard(){
  const panel=dialog.value
  if(!panel?.open || !window.visualViewport)return
  panel.style.maxHeight=window.visualViewport.height*(props.managed?1:0.9)+'px'
  if(panel.contains(document.activeElement))document.activeElement?.scrollIntoView({block:'nearest'})
}
function detach(){window.visualViewport?.removeEventListener('resize',fitKeyboard)}
onUnmounted(detach)
async function open(row?:Countdown){
  stale.value=false
  event.value=row
  base=planBaseline()
  id=row?.id??crypto.randomUUID()
  title.value=row?.title??''
  zone.value=row?.zone??Intl.DateTimeFormat().resolvedOptions().timeZone
  color.value=row?.color??'purple'
  const initial=fields(row?.target??Date.now()+3600000,zone.value)
  date.value=initial.date
  time.value=initial.time
  choice.value=row?.target??(matches.value.length===1?matches.value[0]:undefined)
  confirming.value=false
  error.value=''
  visible.value=true
  await nextTick()
  dialog.value?.showModal()
  window.visualViewport?.addEventListener('resize',fitKeyboard)
  fitKeyboard()
  dialog.value?.scrollTo(0,0)
}
defineExpose({open})
function save(){
  if(confirming.value)return
  if(!title.value.trim()){error.value='Введите название';return}
  if(choice.value===undefined){
    error.value=matches.value.length?'Выберите один из двух моментов':'Такого времени нет в этом часовом поясе'
    return
  }
  return submit({kind:event.value?'edit':'create',event:{
    id,title:title.value.trim(),target:choice.value,zone:zone.value,color:color.value,archived:event.value?.archived??false,
  }})
}
async function submit(action:Command){
  if(pending.value || stale.value)return
  pending.value=true
  try{
    await commitCountdown(action,base)
    dialog.value?.close()
  }catch(e){
    error.value=e instanceof Error?e.message:'Ошибка сохранения'
    const current=planBaseline()
    if(base.isLocal===current.isLocal && base.version!==current.version){
      const original=event.value
      const row=latest.value
      // Only unrelated writes can safely advance the draft's revision.
      if(original && (!row || original.target!==row.target || original.zone!==row.zone ||
          original.title!==row.title || original.color!==row.color || original.archived!==row.archived)){
        stale.value=true
        confirming.value=false
      }else base=current
    }
  }finally{pending.value=false}
}
</script>
<template>
  <dialog v-if="visible" ref="dialog" class="count-editor" :class="{managed}" data-revision-guard aria-labelledby="count-title" @close="visible=false;detach()" @cancel="pending && $event.preventDefault()">
    <form @submit.prevent="save">
      <div v-if="managed" class="record-head">
        <button type="button" :disabled="pending" @click="dialog?.close()">‹  К списку</button>
        {{local?'Локально':'Демо'}}
      </div>
      <h2 v-if="managed" id="count-title">{{event?'Изменить запись':'Новая запись'}}</h2>
      <h2 v-else id="count-title">{{event?'Изменить таймер':'Создать таймер'}}</h2>
      <label>Название <b class="preview">{{title}}</b><input v-model="title" type="text" maxlength="200" required></label>
      <div class="time-fields">
      <label>Дата <b>{{displayDate(date)}}</b><input v-model="date" type="date" min="0001-01-01" max="9999-12-31" required></label>
      <label>Время <b>{{time}}</b><input v-model="time" type="time" required></label>
      </div>
      <p v-if="zone!==deviceZone() || matches.length!==1">{{zone}}</p>
      <select v-if="matches.length>1" v-model="choice" aria-label="Повторяющийся час" required>
        <option :value="undefined" disabled>Выберите момент</option>
        <option v-for="ms in matches" :key="ms" :value="ms">{{new Date(ms).toISOString().slice(11,16)}} UTC</option>
      </select>
      <div class="colors">Цвет
        <button v-for="(hex,key) in palette" :key="key" type="button" :aria-pressed="key===color"
          :aria-label="key==='purple'?'Сиреневый':'Мятный'" :style="{color:hex}" @click="color=key">●</button>
      </div>
      <template v-if="stale">
        <p role="alert">Таймер {{latest?'изменён':'удалён'}} в другой вкладке. Черновик остался в форме.{{latest?' Загрузка заменит черновик.':''}}</p>
        <button v-if="latest" type="button" @click="open(latest)">Загрузить актуальную версию</button>
      </template>
      <p v-else-if="error" role="alert">{{error}}</p>
      <template v-if="confirming">
        <p>Удалить таймер «{{event?.title}}» навсегда?</p>
        <div class="pair">
          <button type="button" :disabled="pending" @click="confirming=false">Отмена</button>
          <button type="button" :disabled="pending" @click="submit({kind:'delete',id})">Да, удалить</button>
        </div>
      </template>
      <template v-else>
        <div class="pair">
          <button type="button" :disabled="pending" @click="dialog?.close()">Отмена</button>
          <button class="primary" :disabled="pending || stale">Сохранить</button>
        </div>
        <div v-if="event && !stale" class="pair">
          <button type="button" :disabled="pending" @click="submit({kind:event.archived?'restore':'archive',id})">{{event.archived?'Восстановить':'В архив'}}</button>
          <button type="button" :disabled="pending" @click="confirming=true">Удалить</button>
        </div>
      </template>
    </form>
  </dialog>
</template>
<style scoped>
dialog{width:min(100% - 40px,436px);border-radius:16px;max-height:90dvh;overflow:auto}
form{gap:12px;grid-template-columns:minmax(0,1fr)}
h2{font:700 21px/25px Inter;margin:0}
label,.colors{font:600 14px/17px Inter;color:#adb5c7}
.preview{max-width:65%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
b{float:right;color:#f4f5fa;font-weight:600}
input,button,select{background:#202532;color:#c6b8ff;border:none;border-radius:12px;min-width:0;height:44px;font:600 13px/16px Inter}
input{margin-top:12px;text-align:center;font-size:16px}
.colors,.pair{display:flex;align-items:center;gap:8px}
.colors button{font-size:22px;width:44px}
.colors button:first-child{margin-left:auto}
.colors [aria-pressed=true]{box-shadow:inset 0 0 0 2px currentColor;background:#202532}
.pair button{flex:1;padding:0}
button.primary{background:#c6b8ff;color:#171926}
[role=alert]{color:var(--gold)}

.time-fields{display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}
.managed{background:var(--bg);border:none;border-radius:0;width:100%;max-width:480px;height:100dvh;padding:calc(20px + env(safe-area-inset-top,0px)) clamp(12px,calc(10vw - 19px),22px) calc(20px + var(--inset))}
.managed::backdrop{background:var(--bg)}
.record-head{display:flex;align-items:center;justify-content:space-between;color:#adb5c7;text-transform:uppercase;font:600 11px/13px Inter}
.record-head button{width:135px}
.managed h2{font:700 25px/30px Inter}
.managed form>label,.managed .time-fields,.managed .colors{background:var(--panel);border-radius:20px;border:1px solid var(--edge);padding:16px}
.managed .pair{gap:10px}
.managed .pair button:first-child{flex:0 0 33%}
.managed input{color:#f4f5fa}
</style>
