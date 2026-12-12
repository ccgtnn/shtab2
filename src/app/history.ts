import { demoCountdowns } from './countdown-view'
import { applyCountdown, type Command } from '../modules/countdowns'
import { bodyCommands } from './body-commands'
import { workoutCommands } from './workout-commands'
import { medicineCommands } from './medicine-commands'
import { practiceCommands } from './practice-commands'
import { activityCommands } from './activity-commands'
import { computed, ref, shallowRef, toRaw, watch } from 'vue'
import { migrateTasks } from './task-history'
import {calculateDiscipline} from '../modules/discipline'
import { habitCommands } from './habit-commands'
import { applyDays, dayAt, days } from './legacy-days'
import { dateKey, shift } from '../shared/calendar'
import { selected, today } from './calendar'
import {
  emptyBackup,openHistory,parseBackup as parseHistoryBackup,projectDays,snapshotDraft,type Backup,
} from './history-data'

export type {Backup} from './history-data'
const localDate=()=>dateKey(new Date())
const {storage,habits,workouts,medicine,meditation,ocd}=openHistory(
  'shtab2-local',localDate,display,
  revision=>local.value && revision===version ? {workouts:localWorkouts.value,medicine:localMedicine.value} : undefined,
)
const initial = emptyBackup()
const localEvents=shallowRef(initial.countdowns)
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
// A full refresh invalidates any quick actions still waiting for their turn.
let generation=0
let queue=Promise.resolve()
const pending=ref(0)
export const saving=computed(()=>busy.value || pending.value>0)
// Expenses still replace the snapshot. Capture the day before waiting for a write.
export function addExpense(expense:{title:string,amount:number}){
  const date=selected.value
  if(!local.value){dayAt(date).expenses.push(expense);return}
  void enqueueQuick(async()=>{
    busy.value=true
    status.value='Сохранение…'
    try{
      const data=draft()
      const entry=data.days[date]??={values:[null,null,null],expenses:[]}
      entry.expenses.push(expense)
      version=await storage.replace(data,version,crypto.randomUUID())
      dayAt(date).expenses.push(expense)
      status.value='Сохранено на телефоне'
    }finally{busy.value=false}
  }).catch(error)
}
// Capture mutable expenses now. The write transaction validates the whole draft.
function draft(){
  return snapshotDraft(toRaw(days),habitData.value,trackingFrom.value,taskData.value,localBody.value,localTimers.value,localGoals.value,localWorkouts.value,localMedicine.value,localMeditation.value,localOcd.value,localEvents.value)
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
  if(!changed || revision!==version+1)generation++
  const partial=local.value && revision===version+1 ? changed : undefined
  const update=(key:keyof Snapshot)=>!partial || partial.has(key)
  if(update('days') || update('ocd') || update('meditation') || update('body') || update('taskData') || update('habitData')){
    applyDays(projectDays(data))
  }
  version=revision
  if(update('countdowns'))localEvents.value=data.countdowns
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
function enqueueQuick(action:(base:ReturnType<typeof planBaseline>)=>Promise<void>){
  pending.value++
  const origin=generation
  const result=queue.then(async()=>{
    while(busy.value)await new Promise<void>(resolve=>{
      const stop=watch(busy,saving=>{if(!saving){stop();resolve()}})
    })
    if(failed.value)throw Error(status.value)
    if(origin!==generation || !local.value)throw Error('Данные изменились в другой вкладке. Повторите отметку.')
    await action(planBaseline())
  })
  queue=result.then(()=>{pending.value--},()=>{pending.value--})
  return result
}

async function saveHabit(isLocal:boolean, write:()=>Promise<void>){
  if(failed.value)throw Error(status.value)
  if(busy.value)throw Error('Дождитесь сохранения и повторите действие.')
  busy.value=true
  if(isLocal)status.value="Сохранение…"
  try{
    await write()
    if(isLocal)status.value='Сохранено на телефоне'
  }catch(e){
    if(isLocal)status.value=""
    if(e instanceof Error && e.message==='conflict'){
      if(isLocal)await reloadConflict()
      throw Error('Данные изменились в другой вкладке. Закройте форму и откройте её снова.')
    }
    throw e
  }finally{busy.value=false}
}

export async function restore(data:Backup){
  if(saving.value||failed.value)return false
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
  // Collapse a burst before the first get. A signal during get schedules one
  // trailing read, including when a foreground write temporarily blocks it.
  let requested=false, running=true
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
  window.addEventListener('pageshow',event=>{if(event.persisted)refresh()})
  window.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh()})
  window.addEventListener('beforeunload',event=>{
    if(saving.value||failed.value){event.preventDefault();event.returnValue=true}
  })
  try{
    const old=await storage.read()
    if(old)display(parseBackup(old.data),old.version)
  }catch(e){error(e)}
  running=false
  if(requested)refresh()
}
export const showData=ref(false)
export const lastExport=ref(0)
try{lastExport.value=Number(localStorage.getItem('shtab2-export'))}catch{lastExport.value=0}

export const habitMarkBaseline = planBaseline
export const { habitsForDisplay, setMetric, markHabitToday, markHabitStatDay, readHabitEditor, commitHabitEditor } =
  habitCommands({ local, habits, habitData, demoStart, failed, status, enqueueQuick, commitActivity, queued: () => queue, saveHabit })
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

const demoEvents=shallowRef(demoCountdowns(Date.now(),Intl.DateTimeFormat().resolvedOptions().timeZone))
export const countdowns=computed(()=>local.value?localEvents.value:demoEvents.value)
export async function commitCountdown(action:Command,base:ReturnType<typeof planBaseline>){
  const conflict='Данные изменились в другой вкладке. Черновик сохранён в форме. Сверьте изменения перед повтором.'
  if(base.isLocal!==local.value)throw Error('Режим изменился. Откройте форму заново.')
  if(!local.value){
    demoEvents.value=applyCountdown(demoEvents.value,action)
    return
  }
  await commitActivity(data=>({countdowns:applyCountdown(data.countdowns,action)}),base,conflict)
}
