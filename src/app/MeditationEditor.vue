<script setup lang="ts">
import {onMounted,ref} from 'vue'
import type {Session} from '../modules/meditation'
import {busy,commitMeditation,planBaseline,practice} from './history'
import { selected, today } from './calendar'

const props=defineProps<{managed?:boolean,initial?:Session}>()
const emit=defineEmits<{close:[],removed:[row:Session]}>()
const dialog=ref<HTMLDialogElement>()
onMounted(()=>dialog.value?.showModal())
const initial=props.initial,id=initial?.id??crypto.randomUUID()
const date=ref(initial?.date??selected.value),minutes=ref(initial?.minutes??5),note=ref(initial?.note??'')
const pending=ref(false),error=ref(''),changed=ref(false)
let base=planBaseline()
const mutation=crypto.randomUUID()
async function save(remove=false){
  if(pending.value||busy.value||changed.value)return
  const row={id,date:date.value,minutes:minutes.value,...(note.value.trim()?{note:note.value.trim()}:{})}
  pending.value=true
  const started=performance.now()
  try{
    await commitMeditation(remove?{kind:'remove',id}:{kind:initial?'edit':'create',row},base,mutation)
    // Keep the modal over the list until a second tap can no longer open a different row.
    await new Promise(resolve=>setTimeout(resolve,Math.max(0,320-(performance.now()-started))))
    if(remove&&initial)emit('removed',initial)
    else selected.value=row.date
    emit('close')
  }catch(e){
    error.value=e instanceof Error?e.message:'Не удалось сохранить.'
    const actual=practice.value.find(s=>s.id===id)
    if(JSON.stringify(actual)!==JSON.stringify(initial)||planBaseline().isLocal!==base.isLocal){
      changed.value=true
      error.value+=' Сессия изменилась. Скопируйте ввод и откройте запись заново.'
    }else base=planBaseline()
  }finally{pending.value=false}
}
function confirmRemoval(){return window.confirm('Удалить запись?')}
</script>
<template>
  <dialog ref="dialog" data-revision-guard @cancel.prevent="!pending&&emit('close')">
    <form @submit.prevent="save()">
      <h2>{{initial?'Изменить сессию':'Записать медитацию'}}</h2>
      <label>Дата<input type="date" required v-model="date" min="0001-01-30" :max="today"></label>
      <label>Длительность, мин<input type="number" inputmode="numeric" v-model.number="minutes" min="1" max="1440" required></label>
      <div class="actions"><button v-for="n in [5,10,15,30]" :key="n" type="button" :aria-pressed="minutes===n" @click="minutes=n">{{n}} мин</button></div>
      <label>Заметка<textarea v-model="note" placeholder="Добавить по желанию"/></label>
      <p v-if="error" role="alert">{{error}}</p>
      <div class="actions">
        <button type="button" :disabled="pending" @click="emit('close')">Отмена</button>
        <button class="green" :disabled="busy||pending||changed">{{initial?'Сохранить':'Добавить '+minutes+' мин'}}</button>
      </div>
      <button v-if="initial" type="button" class="gold" :disabled="busy||pending||changed" @click="(!managed || confirmRemoval()) && save(true)">Удалить</button>
    </form>
  </dialog>
</template>
<style scoped>
dialog{max-height:90dvh;overscroll-behavior:contain}
form{grid-template-columns:minmax(0,1fr);gap:12px}
h2{margin:0;font-size:21px}
label{color:var(--soft);font-size:13px}
input,textarea{min-width:0;color:white;scroll-margin:60px}
textarea{display:block;margin-top:6px;width:100%;resize:vertical;padding:11px;border:1px solid var(--edge);border-radius:10px;background:var(--bg);font:16px system-ui}
.actions{gap:6px}.actions button{font-size:13px}
.actions button:not(.green,[aria-pressed=true]){background:#222735;color:white}
.green{flex:1.6}[role=alert]{color:#ffb8b8}
</style>
