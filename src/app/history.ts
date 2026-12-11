import {ref,watch} from 'vue'
import {current,dateKey,days,selected,today} from './demo'
import {
  emptyBackup,openHistory,parseBackup as parseHistoryBackup,projectDays,setLegacyHabitValue,snapshotBackup,type Backup,
} from './history-data'

export type {Backup} from './history-data'
const localDate=()=>dateKey(new Date())
const {storage}=openHistory('shtab2-local',localDate)
let habitData=emptyBackup().habitData
let trackingFrom=emptyBackup().trackingFrom
export const local=ref(false),status=ref(''),failed=ref(false),busy=ref(false)
let version=0, loading=false, saved=''
let queue=Promise.resolve()
export function snapshot(){
  return snapshotBackup(days,habitData,trackingFrom)
}
export const parseBackup=(data:unknown)=>parseHistoryBackup(data,localDate())
export function setMetric(index:number,value:number|null){
  if(local.value && index>=4 && index<=6){
    if(current.value.values[index]===value)return
    try{
      habitData=setLegacyHabitValue(habitData,index,selected.value,value,today.value)
    }catch(e){
      status.value=e instanceof Error?e.message:'Ошибка отметки'
      return
    }
  }
  current.value.values[index]=value
}
function display(data:ReturnType<typeof parseBackup>,revision:number){
  loading=true
  for(const k of Object.keys(days))delete days[k]
  Object.assign(days,projectDays(data))
  version=revision
  habitData=data.habitData
  trackingFrom=data.trackingFrom
  saved=JSON.stringify(data)
  local.value=true
  loading=false
}
function error(e:unknown){
  failed.value=true
  status.value=e instanceof Error && e.message==='conflict'?'Конфликт вкладок. Скачайте копию и перезагрузите страницу.':'Ошибка хранилища. Изменения могут быть потеряны.'
}
export async function restore(data:Backup){
  if(busy.value||failed.value)return false
  busy.value=true
  try{
    const clean=parseBackup(data)
    display(clean,await storage.replace(clean,version,crypto.randomUUID()))
    status.value='Сохранено на телефоне'
    return true
  }catch(e){error(e);return false}
  finally{busy.value=false}
}
export async function start(){
  try{
    const old=await storage.read()
    if(old)display(parseBackup(old.data),old.version)
  }catch(e){error(e)}
  let pending=0
  watch(days,()=>{
    if(!local.value||loading||failed.value)return
    status.value='Сохранение…'
    busy.value=true
    pending++
    queue=queue.then(async()=>{
      if(failed.value)return
      const data=snapshot()
      const serialized=JSON.stringify(data)
      if(serialized!==saved){
        version=await storage.replace(data,version,crypto.randomUUID())
        saved=serialized
      }
      status.value='Сохранено на телефоне'
    }).catch(error).finally(()=>{busy.value=--pending>0})
  })
  async function refresh(){
    try{
      const old=await storage.read()
      if(old && old.version>version && !busy.value && !failed.value){
        if(document.querySelector('dialog[open]')){error(Error('conflict'));return}
        display(parseBackup(old.data),old.version)
        status.value='Обновлено из другой вкладки'
      }
    }catch(e){error(e)}
  }
  storage.channel?.addEventListener('message',refresh)
  window.addEventListener('focus',refresh)
  window.addEventListener('beforeunload',event=>{
    if(busy.value||failed.value){event.preventDefault();event.returnValue=true}
  })
}
export const showData=ref(false)
export const lastExport=ref(0)
try{lastExport.value=Number(localStorage.getItem('shtab2-export'))}catch{lastExport.value=0}
