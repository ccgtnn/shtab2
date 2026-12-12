<script setup lang="ts">
import {computed,ref,onMounted} from 'vue'
import {useRouter} from 'vue-router'
import {pack,unpack} from '../shared/storage/backup'
import {lastExport,saving,failed,local,parseBackup,restore,showData,snapshot,status,type Backup} from './history'
const router=useRouter()
const dialog=ref<HTMLDialogElement>()
const password=ref(''),message=ref(''),working=ref(false)
const fileName=ref('')
const candidate=ref<ReturnType<typeof parseBackup>>()
const dayCount=computed(()=>candidate.value?new Set([
  ...Object.keys(candidate.value.days),
  ...candidate.value.body.sleep.map(row=>row.date),
  ...candidate.value.body.wellbeing.map(row=>row.date),
  ...candidate.value.body.weight.map(row=>row.date),
  ...candidate.value.workouts.home.map(row=>row.date),
  ...candidate.value.workouts.sessions.map(row=>row.date),
  ...candidate.value.medicine.marks.map(mark=>mark.date),
  ...candidate.value.meditation.map(row=>row.date),
  ...candidate.value.ocd.map(row=>row.date),
  ...candidate.value.taskData.occurrences.flatMap(row=>row.date?[row.date]:[]),
  ...candidate.value.habitData.marks.map(mark=>mark.date),
]).size:0)
const last=lastExport
const canShare=!!navigator.canShare?.({files:[new File(['{}'],'backup.json',{type:'application/json'})]})
onMounted(()=>dialog.value?.showModal())
function close(){
  if(working.value)return
  showData.value=false
  if(window.history.state?.back)router.back()
}
function rememberExport(time:number){
  last.value=time
  try{
    if(time)localStorage.setItem('shtab2-export',String(time))
    else localStorage.removeItem('shtab2-export')
  }catch{
    // The reminder is optional and independent of the backup and IndexedDB.
  }
}
async function apply(data:Backup){
  if(working.value || saving.value)return
  working.value=true
  const restored=await restore(data)
  working.value=false
  if(restored){
    rememberExport(0)
    void Promise.resolve().then(()=>navigator.storage?.persist?.()).catch(()=>{})
    close()
  }
}
async function exportFile(share:boolean){
  if(working.value || saving.value)return
  working.value=true
  try{
    const bytes=await pack(snapshot(),password.value)
    const file=new File([bytes],'shtab2-'+Date.now()+'.json',{type:'application/json'})
    if(share) await navigator.share({files:[file]})
    else{
      const link=document.createElement('a')
      link.href=URL.createObjectURL(file)
      link.download=file.name
      link.click()
      setTimeout(()=>URL.revokeObjectURL(link.href),30000)
    }
    rememberExport(Date.now())
    message.value='Проверьте, что файл сохранён вне приложения.'
  }catch{message.value='Экспорт отменён или недоступен.'}
  finally{working.value=false}
}
async function read(event:Event){
  const input=event.target as HTMLInputElement
  const file=input.files?.[0]
  if(!file)return
  fileName.value=file.name
  input.value=''
  working.value=true
  candidate.value=undefined
  message.value=''
  try{
    candidate.value=parseBackup(await unpack(await file.text(),password.value))
  }catch{message.value='Файл не принят. Проверьте формат и пароль.'}
  finally{working.value=false}
}
</script>
<template>
  <dialog ref="dialog" aria-label="Данные и копии" @cancel.prevent="close">
    <div class="line heading"><h2>Данные и копии</h2><button :disabled="working" aria-label="Закрыть данные" @click="close">✕</button></div>
    <p v-if="failed" role="alert">{{status}}</p>
    <p>Данные хранятся в браузере. Другие проекты на этом же домене могут иметь к ним доступ. До выделения отдельного домена используйте тестовые записи.</p>
    <template v-if="!local">
      <p>В локальном режиме примеры исчезнут. Изменения в демо не переносятся.</p>
      <button class="primary" :disabled="saving||failed||working" @click="apply({app:'shtab2',schemaVersion:1,days:{}})">Начать с чистого листа</button>
    </template>
    <p v-else>Очистка браузера удалит историю. {{last?'Последний экспорт · '+new Date(last).toLocaleDateString('ru-RU'):'Создайте первую копию.'}}</p>
    <form @submit.prevent>
      <label>Пароль копии<input :disabled="working" v-model="password" type="password" autocomplete="off" placeholder="Без пароля — открытый JSON"></label>
      <p>Пароль защищает только файл. Восстановить забытый пароль нельзя.</p>
      <template v-if="local">
        <button type="button" :disabled="saving||working" @click="exportFile(false)">Скачать копию</button>
        <button v-if="canShare" type="button" :disabled="saving||working" @click="exportFile(true)">Поделиться</button>
      </template>
      <label class="file">
        Восстановить из файла
        <input type="file" accept=".json,application/json" :disabled="working||saving||failed" @change="read">
      </label>
      <p v-if="fileName">{{ fileName }}</p>
      <p role="status">{{message}}</p>
      <template v-if="candidate">
        <p>В копии дней с записями — {{dayCount}}. Дел — {{candidate.taskData.tasks.length}}, привычек — {{candidate.habitData.habits.length}}, целей — {{candidate.goals.length}}, таймеров событий — {{candidate.countdowns.length}}. Текущие данные будут полностью заменены. Сначала сохраните их копию.</p>
        <button type="button" :disabled="working||saving||failed" @click="apply(candidate)">Заменить данные</button>
      </template>
    </form>
    <slot/>
  </dialog>
</template>
<style scoped>
dialog{max-height:85dvh;scroll-padding-top:68px}
.heading{position:sticky;top:-16px;z-index:1;margin:-16px -16px 14px;padding:10px 16px;background:var(--panel);border-bottom:1px solid var(--edge)}
.heading button{color:var(--soft);background:#222735}
dialog>p{margin-bottom:12px}
button.primary{width:100%}
form{margin-top:16px;border-top:1px solid var(--edge);padding-top:16px;gap:10px;grid-template-columns:minmax(0,1fr)}
form p{margin:0}
.file{position:relative;display:grid;place-items:center;min-height:46px;border-radius:12px;border:1px solid var(--edge);background:#222735;color:var(--purple);font-size:14px;font-weight:600}
.file:focus-within{outline:2px solid var(--purple)}
.file:has(:disabled){opacity:.45}
.file input{position:absolute;inset:0;height:100%;opacity:0;margin:0;cursor:pointer}
[role=status]:empty{display:none}
[role=status]{color:var(--purple)}
[role=alert]{color:#ffb9bf}
</style>
