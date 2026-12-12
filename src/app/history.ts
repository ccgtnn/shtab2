import { bodyCommands } from './body-commands'
import { workoutCommands } from './workout-commands'
import { medicineCommands } from './medicine-commands'
import { practiceCommands } from './practice-commands'
import { applyGoal, type Goal, type GoalAction } from '../modules/goals'
import {computed,ref,shallowRef,watch} from 'vue'
import {applyTimer,reconcileTimer,type TaskData,type Segment,type TimerCommand} from '../modules/tasks'
import {applyPlanEdit,type PlanEdit} from './plan-actions'
import {displayPlan,migrateTasks} from './task-history'
import {calculateDiscipline} from '../modules/discipline'
import {
  clearHabitMark,getHabitDay,habitDataSchema,habitRepository,setHabitMark,
  type Habit,type HabitData,type HabitDay,type HabitId,type HabitMark,type HabitScheduleVersion,type LocalDate,
} from '../modules/habits'
import {current,dateKey,dayAt,days,refreshToday,selected,shift,today} from './demo'
import {
  emptyBackup,legacyHabitData,legacyHabitIndex,openHistory,parseBackup as parseHistoryBackup,projectDays,setLegacyHabitValue,snapshotBackup,type Backup,
} from './history-data'

import {canEditHabitStatDay} from './habit-stats'

export type {Backup} from './history-data'
const localDate=()=>dateKey(new Date())
const {storage,habits,workouts,medicine,meditation,ocd}=openHistory('shtab2-local',localDate)
const initial = emptyBackup()
const localOcd=shallowRef(initial.ocd)
const localMeditation=shallowRef(initial.meditation)
const localMedicine=shallowRef(initial.medicine)
const localWorkouts=shallowRef(initial.workouts)
const localBody=shallowRef(initial.body)
const localGoals=shallowRef<Goal[]>([])
const demoGoals=shallowRef<Goal[]>([])
const localTimers=shallowRef<Segment[]>([])
const demoTimers=shallowRef<Segment[]>([])
const taskData=shallowRef(initial.taskData)
const habitData=shallowRef(initial.habitData)
const trackingFrom=ref(initial.trackingFrom)
const demoStart=shift(today.value,-6)
export const local=ref(false),status=ref(''),failed=ref(false),busy=ref(false)
const demoHabits=shallowRef<readonly Habit[]>()
const demoMarks=shallowRef<readonly HabitMark[]>([])
let demoVersion=0
const demoData=computed<HabitData>(()=>{
  const legacy=legacyHabitData(days,demoStart)
  const habits=demoHabits.value ?? legacy.habits
  const owners=new Map(habits.map(habit=>[habit.id,habit]))
  const legacyMarks=legacy.marks.filter(mark=>{
    const habit=owners.get(mark.habitId)
    return habit && mark.date>=habit.startsOn && (!habit.archivedOn || mark.date<habit.archivedOn)
  })
  return {habits,marks:[...legacyMarks,...demoMarks.value]}
})
const demoRepository=habitRepository({
  async read(){return {version:demoVersion,data:{habitData:demoData.value}}},
  async update(transform,expectedVersion){
    if(demoVersion!==expectedVersion)throw Error('conflict')
    const {habitData:data}=transform({habitData:demoData.value})
    demoHabits.value=habitDataSchema.parse(data).habits
    return ++demoVersion
  },
},emptyBackup)
export const habitsForDisplay=computed<HabitData>(()=>local.value ? habitData.value : demoData.value)
export const disciplineForDisplay=computed(()=>calculateDiscipline(habitsForDisplay.value, {
  today:today.value, trackingFrom:local.value ? trackingFrom.value : demoStart,
}))
let version=0
// Only direct habit and expense edits need the legacy write queue.
// Projecting a committed revision must never enqueue another snapshot.
const pendingEdits=ref(0)
export function addExpense(expense:{title:string,amount:number}){
  current.value.expenses.push(expense)
  if(local.value)pendingEdits.value++
}
let queue=Promise.resolve()
export function snapshot(){
  return snapshotBackup(days,habitData.value,trackingFrom.value,taskData.value,localBody.value,localTimers.value,localGoals.value,localWorkouts.value,localMedicine.value,localMeditation.value,localOcd.value)
}

const demoTasks=shallowRef(migrateTasks(days))
export const goals=computed(()=>local.value?localGoals.value:demoGoals.value)
export const timers=computed(()=>local.value?localTimers.value:demoTimers.value)
export const activeTasks=computed(()=>local.value?taskData.value:demoTasks.value)
export const plan=computed(()=>displayPlan(activeTasks.value,selected.value))
export const planBaseline=()=>({version,isLocal:local.value})

export async function commitPlan(edit:PlanEdit | TimerCommand, baseline=planBaseline()){
  const conflict='План изменился в другой вкладке. Закройте форму и откройте её заново.'
  if(baseline.isLocal!==local.value || baseline.version!==version)throw Error(conflict)
  const stamp=Date.now()
  const now=dateKey(new Date(stamp))
  function change(data:TaskData, log:Segment[]){
    if(edit.kind==='start'||edit.kind==='stop'){
      return {taskData:data,timers:applyTimer(data,log,edit,stamp)}
    }
    const updated=applyPlanEdit(data,edit,now)
    return {taskData:updated,timers:reconcileTimer(updated,log,stamp)}
  }
  if(!local.value){
    const result=change(demoTasks.value,demoTimers.value)
    demoTasks.value=result.taskData
    demoTimers.value=result.timers
    return
  }
  return commitActivity(snapshot=>change(snapshot.taskData,snapshot.timers),baseline,conflict)
}

export async function commitGoal(action:GoalAction,baseline=planBaseline()){
  const conflict='Данные изменились в другой вкладке. Откройте цель заново.'
  if(baseline.isLocal!==local.value || baseline.version!==version)throw Error(conflict)
  const now=localDate()
  if(!local.value){
    demoGoals.value=applyGoal(demoGoals.value,action,now)
    return
  }
  return commitActivity(snapshot=>({goals:applyGoal(snapshot.goals,action,now)}),baseline,conflict)
}

type Snapshot=ReturnType<typeof emptyBackup>
async function commitActivity(transform:(snapshot:Snapshot)=>Partial<Snapshot>,
  baseline:ReturnType<typeof planBaseline>,conflict:string){
  return commitRevision(()=>storage.update(raw=>{
    const snapshot=raw??emptyBackup()
    return {...snapshot,...transform(snapshot)}
  },baseline.version,crypto.randomUUID()),conflict)
}

async function commitRevision(save:()=>Promise<number>,conflict:string){
  if(failed.value)throw Error(status.value)
  if(busy.value)throw Error('Дождитесь сохранения и повторите действие.')
  busy.value=true
  status.value='Сохранение…'
  try{
    await save()
    const record=await storage.read()
    if(!record)throw Error('Не удалось прочитать план.')
    display(record.data,record.version)
    status.value='Сохранено на телефоне'
  }catch(e){
    status.value=''
    if(e instanceof Error && e.message==='conflict'){
      const latest=await storage.read()
      if(latest)display(latest.data,latest.version)
      throw Error(conflict)
    }
    if(e instanceof RangeError)throw e
    throw Error('Не удалось сохранить изменения. Проверьте хранилище и повторите.')
  }finally{busy.value=false}
}
export const parseBackup=(data:unknown)=>parseHistoryBackup(data,localDate())

export function setMetric(index:number,value:number|null){
  if(index<=3)return
  if(local.value && index>=4 && index<=6){
    if(current.value.values[index]===value)return
    try{
      habitData.value=setLegacyHabitValue(habitData.value,index,selected.value,value,today.value)
    }catch(e){
      status.value=e instanceof Error?e.message:'Ошибка отметки'
      return
    }
  }
  if(!local.value && index>=4 && index<=6){
    demoMarks.value=demoMarks.value.filter(mark=>legacyHabitIndex(mark.habitId)!==index || mark.date!==selected.value)
  }
  current.value.values[index]=value
  if(local.value)pendingEdits.value++
}
export function markHabitToday(day:HabitDay,value:boolean|number|null){
  const now=refreshToday()
  if(day.date!==now)return 'date-changed'
  return writeHabitMark(day,now,value)
}

export function habitMarkBaseline(){
  return {isLocal:local.value,version}
}

export async function markHabitStatDay(day:HabitDay,value:boolean|number|null,baseline:ReturnType<typeof habitMarkBaseline>){
  const now=refreshToday()
  const habit=habitsForDisplay.value.habits.find(item=>item.id===day.habit.id)
  if(!habit || !canEditHabitStatDay(getHabitDay(habit,habitsForDisplay.value.marks,day.date,now),now)){
    throw Error('Эту дату можно только просматривать.')
  }
  if(baseline.isLocal || local.value){
    await commitHabitEditor({kind:'mark',id:habit.id,date:day.date,value},baseline,now)
    return 'saved'
  }
  return writeHabitMark(day,now,value)
}

function writeHabitMark(day:HabitDay,now:LocalDate,value:boolean|number|null){
  if(failed.value)return 'failed'
  const date=day.date
  try{
    const data=habitsForDisplay.value
    const habit=data.habits.find(item=>item.id===day.habit.id)
    if(!habit)throw Error('Привычка недоступна')
    const marks=value===null
      ?clearHabitMark(habit,data.marks,date,now)
      :setHabitMark(habit,data.marks,date,value,now)
    if(local.value){habitData.value={...data,marks};pendingEdits.value++}
    const index=legacyHabitIndex(habit.id)
    if(index!==undefined)dayAt(date).values[index]=value===true?1:value===false?null:value
    if(!local.value)demoMarks.value=marks.filter(mark=>mark.value===false || legacyHabitIndex(mark.habitId)===undefined)
    return 'saved'
  }catch(e){
    status.value=e instanceof Error?e.message:'Ошибка отметки'
    return 'failed'
  }
}
function display(data:ReturnType<typeof parseBackup>,revision:number){
  for(const k of Object.keys(days))delete days[k]
  Object.assign(days,projectDays(data))
  version=revision
  localMedicine.value=data.medicine
  localMeditation.value=data.meditation
  localOcd.value=data.ocd
  localWorkouts.value=data.workouts
  localBody.value=data.body
  localGoals.value=data.goals
  localTimers.value=data.timers
  taskData.value=data.taskData
  habitData.value=data.habitData
  trackingFrom.value=data.trackingFrom
  local.value=true
}
function error(e:unknown){
  failed.value=true
  status.value=e instanceof Error && e.message==='conflict'?'Конфликт вкладок. Скачайте копию и перезагрузите страницу.':'Ошибка хранилища. Изменения могут быть потеряны.'
}
export async function readHabitEditor(){
  if(local.value)await queue
  const isLocal=local.value
  return {...await (isLocal?habits:demoRepository).read(),isLocal}
}

type HabitEdit =
  | {kind:'mark'; id:HabitId; date:LocalDate; value:boolean|number|null}
  | {kind:'create'; habit:Habit}
  | {kind:'replace'; id:HabitId; habit:Habit}
  | {kind:'archive'; id:HabitId; date:LocalDate}
  | {kind:'edit'; id:HabitId; patch:Pick<Habit,'name'|'color'|'iconId'>; schedule?:HabitScheduleVersion}

export async function commitHabitEditor(
  edit:HabitEdit, baseline:Pick<Awaited<ReturnType<typeof readHabitEditor>>,'version'|'isLocal'>, date:LocalDate,
){
  if(baseline.isLocal!==local.value)throw Error('Данные изменились в другой вкладке. Откройте форму заново.')
  if(failed.value)throw Error(status.value)
  if(busy.value)throw Error('Дождитесь сохранения и повторите действие.')
  const repository=baseline.isLocal?habits:demoRepository
  const write={version:baseline.version,mutation:crypto.randomUUID()}
  busy.value=true
  try{
    switch(edit.kind){
      case 'mark':
        if(edit.value===null)await repository.clearMark(edit.id,edit.date,date,write)
        else await repository.setMark(edit.id,edit.date,edit.value,date,write)
        break
      case 'create': await repository.create(edit.habit,write); break
      case 'replace': await repository.replace(edit.id,edit.habit,date,write); break
      case 'archive': await repository.archive(edit.id,edit.date,date,write); break
      case 'edit':
        await repository.edit(edit.id,edit.patch,write,edit.schedule && {version:edit.schedule,today:date})
        break
    }
    if(baseline.isLocal){
      const committed=await storage.read()
      if(!committed)throw Error('Снимок не найден. Откройте форму заново.')
      display(committed.data,committed.version)
      status.value='Сохранено на телефоне'
    }
  }catch(e){
    if(e instanceof Error && e.message==='conflict'){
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
      version=await storage.replace(snapshot(),version,crypto.randomUUID())
      status.value='Сохранено на телефоне'
    }).catch(error).finally(()=>{busy.value=--pending>0})
  })
  async function refresh(){
    try{
      const old=await storage.read()
      if(old && old.version>version && !busy.value && !failed.value){
        if(document.querySelector('dialog[open]:not([data-revision-guard])')){error(Error('conflict'));return}
        display(parseBackup(old.data),old.version)
        status.value='Обновлено из другой вкладки'
      }
    }catch(e){error(e)}
  }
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

const journals = {
  local, localDate, planBaseline, commitRevision, commitActivity,
  localBody, localWorkouts, localMedicine, localMeditation, localOcd,
  workouts, medicine, meditation, ocd,
}
export const { exercises, commitHome, commitStrength } = workoutCommands(journals)
export const { entries, commitEntry, measurements, commitWeight, nights, sleepWindow, commitSleep } = bodyCommands(journals)
export const { medicineData, commitMedicine } = medicineCommands(journals)
export const { practice, commitMeditation, ratings, commitOcd } = practiceCommands(journals)
