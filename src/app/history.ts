import { bodyCommands } from './body-commands'
import { workoutCommands } from './workout-commands'
import { medicineCommands } from './medicine-commands'
import { practiceCommands } from './practice-commands'
import { activityCommands } from './activity-commands'
import { computed, ref, shallowRef, toRaw, watch } from 'vue'
import { migrateTasks } from './task-history'
import {calculateDiscipline} from '../modules/discipline'
import { habitCommands } from './habit-commands'
import { applyDays, current, days } from './legacy-days'
import { dateKey, shift } from '../shared/calendar'
import { today } from './calendar'
import {
  emptyBackup,openHistory,parseBackup as parseHistoryBackup,projectDays,snapshotDraft,type Backup,
} from './history-data'

export type {Backup} from './history-data'
const localDate=()=>dateKey(new Date())
const {storage,habits,workouts,medicine,meditation,ocd}=openHistory('shtab2-local',localDate,display)
const initial = emptyBackup()
const localOcd=shallowRef(initial.ocd)
const localMeditation=shallowRef(initial.meditation)
const localMedicine=shallowRef(initial.medicine)
const localWorkouts=shallowRef(initial.workouts)
const localBody=shallowRef(initial.body)
const localGoals=shallowRef(initial.goals)
const localTimers=shallowRef(initial.timers)
const taskData=shallowRef(initial.taskData)
const habitData=shallowRef(initial.habitData)
const trackingFrom=ref(initial.trackingFrom)
const demoStart=shift(today.value,-6)
export const local=ref(false),status=ref(''),failed=ref(false),busy=ref(false)
let version=0
// Only direct habit and expense edits need the legacy write queue.
// Projecting a committed revision must never enqueue another snapshot.
const pendingEdits=ref(0)
function enqueueEdit(){
  if(local.value)pendingEdits.value++
}
export function addExpense(expense:{title:string,amount:number}){
  current.value.expenses.push(expense)
  enqueueEdit()
}
let queue=Promise.resolve()
// Capture mutable expenses now. The write transaction validates the whole draft.
function draft(){
  return snapshotDraft(toRaw(days),habitData.value,trackingFrom.value,taskData.value,localBody.value,localTimers.value,localGoals.value,localWorkouts.value,localMedicine.value,localMeditation.value,localOcd.value)
}

export const snapshot=()=>parseBackup(draft())

export const planBaseline=()=>({version,isLocal:local.value})

type Snapshot=ReturnType<typeof emptyBackup>
async function commitActivity(transform:(snapshot:Snapshot)=>Partial<Snapshot>,
  baseline:ReturnType<typeof planBaseline>,conflict:string){
  return commitRevision(()=>storage.update(raw=>{
    const snapshot=raw??emptyBackup()
    return {...snapshot,...transform(snapshot)}
  },baseline.version,crypto.randomUUID()),conflict)
}

async function reloadConflict(){
  const latest=await storage.read()
  if(latest && latest.version>version)display(parseBackup(latest.data),latest.version)
}

async function commitRevision(save:()=>Promise<number>,conflict:string){
  if(failed.value)throw Error(status.value)
  if(busy.value)throw Error('Дождитесь сохранения и повторите действие.')
  busy.value=true
  status.value='Сохранение…'
  try{
    await save()
    status.value='Сохранено на телефоне'
  }catch(e){
    status.value=''
    if(e instanceof Error && e.message==='conflict'){
      await reloadConflict()
      throw Error(conflict)
    }
    if(e instanceof RangeError)throw e
    throw Error('Не удалось сохранить изменения. Проверьте хранилище и повторите.')
  }finally{busy.value=false}
}
export const parseBackup=(data:unknown)=>parseHistoryBackup(data,localDate())

function display(data:Snapshot,revision:number,changed?:ReadonlySet<keyof Snapshot>){
  if(local.value && revision<=version)return
  const partial=local.value && revision===version+1 ? changed : undefined
  const update=(key:keyof Snapshot)=>!partial || partial.has(key)
  if(update('days') || update('ocd') || update('meditation') || update('body') || update('taskData') || update('habitData')){
    applyDays(projectDays(data))
  }
  version=revision
  if(update('medicine'))localMedicine.value=data.medicine
  if(update('meditation'))localMeditation.value=data.meditation
  if(update('ocd'))localOcd.value=data.ocd
  if(update('workouts'))localWorkouts.value=data.workouts
  if(update('body'))localBody.value=data.body
  if(update('goals'))localGoals.value=data.goals
  if(update('timers'))localTimers.value=data.timers
  if(update('taskData'))taskData.value=data.taskData
  if(update('habitData'))habitData.value=data.habitData
  if(update('trackingFrom'))trackingFrom.value=data.trackingFrom
  local.value=true
}
function error(e:unknown){
  failed.value=true
  status.value=e instanceof Error && e.message==='conflict'?'Конфликт вкладок. Скачайте копию и перезагрузите страницу.':'Ошибка хранилища. Изменения могут быть потеряны.'
}
async function saveHabit(isLocal:boolean, write:()=>Promise<void>){
  if(failed.value)throw Error(status.value)
  if(busy.value)throw Error('Дождитесь сохранения и повторите действие.')
  busy.value=true
  try{
    await write()
    if(isLocal)status.value='Сохранено на телефоне'
  }catch(e){
    if(e instanceof Error && e.message==='conflict'){
      if(isLocal)await reloadConflict()
      throw Error('Данные изменились в другой вкладке. Закройте форму и откройте её снова.')
    }
    throw e
  }finally{busy.value=false}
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
  watch(pendingEdits,()=>{
    if(!local.value||failed.value)return
    status.value='Сохранение…'
    busy.value=true
    pending++
    queue=queue.then(async()=>{
      if(failed.value)return
      version=await storage.replace(draft(),version,crypto.randomUUID())
      status.value='Сохранено на телефоне'
    }).catch(error).finally(()=>{busy.value=--pending>0})
  })
  // Collapse a burst before the first get. A signal during get schedules one
  // trailing read, including when a foreground write temporarily blocks it.
  let requested=false, running=false
  function refresh(){
    if(failed.value)return
    requested=true
    if(running || busy.value)return
    running=true
    queueMicrotask(async()=>{
      try{
        while(requested && !busy.value && !failed.value){
          requested=false
          const old=await storage.read()
          if(failed.value || !old || old.version<=version)continue
          if(busy.value){requested=true;break}
          if(document.querySelector('dialog[open]:not([data-revision-guard])')){error(Error('conflict'));return}
          display(parseBackup(old.data),old.version)
          status.value='Обновлено из другой вкладки'
        }
      }catch(e){error(e)}
      finally{running=false}
    })
  }
  watch(busy,saving=>{if(!saving && requested)refresh()})
  storage.channel?.addEventListener('message',refresh)
  window.addEventListener('focus',refresh)
  window.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh()})
  window.addEventListener('beforeunload',event=>{
    if(busy.value||failed.value){event.preventDefault();event.returnValue=true}
  })
}
export const showData=ref(false)
export const lastExport=ref(0)
try{lastExport.value=Number(localStorage.getItem('shtab2-export'))}catch{lastExport.value=0}

export const habitMarkBaseline = planBaseline
export const { habitsForDisplay, setMetric, markHabitToday, markHabitStatDay, readHabitEditor, commitHabitEditor } =
  habitCommands({ local, habits, habitData, demoStart, failed, status, enqueueEdit, queued: () => queue, saveHabit })
export const disciplineForDisplay=computed(()=>calculateDiscipline(habitsForDisplay.value, {
  today:today.value, trackingFrom:local.value ? trackingFrom.value : demoStart,
}))

const journals = {
  local, localDate, planBaseline, commitRevision, commitActivity, taskData, localGoals, localTimers,
  localBody, localWorkouts, localMedicine, localMeditation, localOcd,
  workouts, medicine, meditation, ocd,
}
export const { goals, timers, activeTasks, plan, commitPlan, commitGoal } = activityCommands(journals, migrateTasks(days))
export const { exercises, commitHome, commitStrength } = workoutCommands(journals)
export const { entries, commitEntry, measurements, commitWeight, nights, sleepWindow, commitSleep } = bodyCommands(journals)
export const { medicineData, commitMedicine } = medicineCommands(journals)
export const { practice, commitMeditation, ratings, commitOcd } = practiceCommands(journals)
