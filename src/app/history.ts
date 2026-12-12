import {applyOcd,parseOcd,type Action as OcdAction} from '../modules/ocd'
import {applyMeditation,parseMeditation,type Action as MeditationAction} from '../modules/meditation'
import {archiveMedicine,createMedicine,reviseMedicine,setIntake,type IntakeKey,type Medicine,type MedicineVersion} from '../modules/medicine'
import {sampleMedicine} from './medicine-demo'
import {home,strength,type Session,type HomeSet} from '../modules/workouts'
import {demoExercises} from './home-view'
import {applyWeight,type WeightAction} from '../modules/weight'
import {demoWeights} from './weight-view'
import {demoNights} from './sleep-view'
import { sleep, defaultTarget, targetWindow, type Night, type Target } from '../modules/sleep'
import { applyEntry,type EntryAction } from './wellbeing-entry'
import { type Wellbeing } from '../modules/wellbeing'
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
const localOcd=shallowRef(emptyBackup().ocd)
const localMeditation=shallowRef(emptyBackup().meditation)
const localMedicine=shallowRef(emptyBackup().medicine)
const localWorkouts=shallowRef(emptyBackup().workouts)
const localBody=shallowRef(emptyBackup().body)
const localGoals=shallowRef<Goal[]>([])
const demoGoals=shallowRef<Goal[]>([])
const localTimers=shallowRef<Segment[]>([])
const demoTimers=shallowRef<Segment[]>([])
const taskData=shallowRef(emptyBackup().taskData)
const habitData=shallowRef(emptyBackup().habitData)
const trackingFrom=ref(emptyBackup().trackingFrom)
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

const demoWorkouts=shallowRef(demoExercises(today.value))
export const exercises=computed(()=>local.value?localWorkouts.value:demoWorkouts.value)
export async function commitHome(kind:'create'|'edit'|'remove'|'restore',row:HomeSet,baseline:ReturnType<typeof planBaseline>,mutation:string=crypto.randomUUID()){
  const conflict='Данные изменились в другой вкладке. Проверьте подходы и повторите.'
  if(row.date>localDate())throw RangeError('Выберите прошедшую дату или сегодня.')
  if(baseline.isLocal!==local.value)throw Error(conflict)
  if(!local.value){
    const data=demoWorkouts.value
    demoWorkouts.value=kind==='edit'?home.edit(data,row.id,row)
      :kind==='remove'?home.remove(data,row.id):home[kind](data,row)
    return
  }
  const write={version:baseline.version,mutation}
  const api=workouts.home
  return commitRevision(()=>kind==='edit'?api.edit(row.id,row,write)
    :kind==='remove'?api.remove(row.id,write):api[kind](row,write),conflict)
}

export async function commitStrength(kind:'create'|'edit'|'remove'|'restore',row:Session,baseline:ReturnType<typeof planBaseline>){
  const conflict='Данные изменились в другой вкладке. Ваш ввод сохранён в форме.'
  if(row.date>localDate())throw RangeError('Нельзя записывать будущую тренировку.')
  if(baseline.isLocal!==local.value)throw Error(conflict)
  if(!local.value){
    const data=demoWorkouts.value
    demoWorkouts.value=kind==='edit'?strength.edit(data,row.id,row)
      :kind==='remove'?strength.remove(data,row.id):strength[kind](data,row)
    return
  }
  const write={version:baseline.version,mutation:crypto.randomUUID()}
  const api=workouts.strength
  return commitRevision(()=>kind==='edit'?api.edit(row.id,row,write)
    :kind==='remove'?api.remove(row.id,write):api[kind](row,write),conflict)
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
const demoEntries=shallowRef<Wellbeing[]>([])
for(let i=0;i<30;i++){
  if(i%11===8)continue
  const date=shift(today.value,-i)
  const base={date,id:crypto.randomUUID(),kind:'metrics' as const}
  const row:Wellbeing=i===0&&new Date().getHours()<19?{...base,notes:'Прогулка утром'}:i===5?{...base,notes:'Спокойная прогулка'}:{
    ...base,mood:[7,8,6,9,7,5,8][i%7],energy:[5,7,8,8,4,7,9][i%7],
    physical:8-i%4,effectiveness:i%6===3?null:9-i%5,
    ...(i===0?{symptoms:['Усталость','Сонливость'],notes:'Утром было много сил.\nПосле обеда вышел на прогулку.'}:{}),
  }
  demoEntries.value.push(row)
}
export const entries=computed(()=>local.value?localBody.value.wellbeing:demoEntries.value)
export async function commitEntry(action:EntryAction,baseline:ReturnType<typeof planBaseline>){
  const conflict='Данные изменились в другой вкладке. Черновик сохранён в форме. Скопируйте его и откройте запись заново.'
  if(baseline.isLocal!==local.value||baseline.version!==version)throw Error(conflict)
  const now=new Date()
  const change=(rows:readonly Wellbeing[])=>applyEntry(rows,action,dateKey(now),now.toTimeString().slice(0,5))
  if(!local.value){
    demoEntries.value=change(entries.value)
    return
  }
  return commitActivity(({body})=>({body:{...body,wellbeing:change(body.wellbeing)}}),baseline,conflict)
}

const demoMass=shallowRef(demoWeights(today.value))
export const measurements=computed(()=>local.value?localBody.value.weight:demoMass.value)
export async function commitWeight(action:WeightAction,baseline:ReturnType<typeof planBaseline>){
  const conflict='Данные изменились в другой вкладке. Ввод остался в форме. Сверьте запись перед повторной правкой.'
  if(baseline.isLocal!==local.value || baseline.version!==version)throw Error(conflict)
  const date=localDate()
  if(!local.value){
    demoMass.value=applyWeight(demoMass.value,action,date)
    return
  }
  return commitActivity(({body})=>({body:{...body,weight:applyWeight(body.weight,action,date)}}),baseline,conflict)
}

const demoSleep=shallowRef(demoNights(today.value,shift))
const demoWindow=shallowRef<Target>(defaultTarget)
export const nights=computed(()=>local.value?localBody.value.sleep:demoSleep.value)
export const sleepWindow=computed(()=>local.value?localBody.value.target??defaultTarget:demoWindow.value)
type SleepAction =
  | {kind:'target',target:Target}
  | {kind:'add'|'restore',row:Night}
  | {kind:'edit',row:Night}
  | {kind:'remove',id:string}

export async function commitSleep(action:SleepAction,baseline:ReturnType<typeof planBaseline>){
  const conflict='Данные изменились в другой вкладке. Откройте форму заново.'
  if(baseline.isLocal!==local.value||baseline.version!==version)throw Error(conflict)
  function apply(rows:Night[]){
    if(action.kind==='target')return {sleep:rows,target:targetWindow(action.target.bed,action.target.wake)}
    if(action.kind==='remove')return {sleep:sleep.remove(rows,action.id)}
    if(action.row.date>localDate())throw RangeError('Выберите прошедшую дату или сегодня.')
    return {sleep:action.kind==='edit'?sleep.edit(rows,action.row.id,action.row):
      action.kind==='restore'?sleep.restore(rows,action.row):sleep.create(rows,action.row)}
  }
  if(!local.value){
    const result=apply(demoSleep.value)
    demoSleep.value=result.sleep
    if(result.target)demoWindow.value=result.target
    return
  }
  return commitActivity(({body})=>({body:{...body,...apply(body.sleep)}}),baseline,conflict)
}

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

const demoMedicine=shallowRef(sampleMedicine(today.value))
export const medicineData=computed(()=>local.value?localMedicine.value:demoMedicine.value)
type MedicineAction=
  | {kind:'create',row:Medicine}
  | {kind:'revise',id:string,version:MedicineVersion}
  | {kind:'archive',id:string}
  | {kind:'mark',key:IntakeKey,taken:boolean}
export async function commitMedicine(a:MedicineAction,base=planBaseline()){
  const conflict='Данные изменились в другой вкладке. Проверьте изменения перед повторной отправкой.'
  if(base.isLocal!==local.value)throw Error(conflict)
  if(!local.value){
    const data=demoMedicine.value,date=localDate()
    demoMedicine.value=a.kind==='create'?createMedicine(data,a.row,date)
      :a.kind==='revise'?reviseMedicine(data,a.id,a.version,date)
      :a.kind==='archive'?archiveMedicine(data,a.id,date):setIntake(data,a.key,a.taken,date)
    return
  }
  const write={version:base.version,mutation:crypto.randomUUID()}
  return commitRevision(()=>a.kind==='create'?medicine.create(a.row,write)
    :a.kind==='revise'?medicine.revise(a.id,a.version,write)
    :a.kind==='archive'?medicine.archive(a.id,write):medicine.setIntake(a.key,a.taken,write),conflict)
}

const demoMeditation=shallowRef(parseMeditation([5,10,5].map((minutes,i)=>({
  minutes,date:shift(today.value,-2*i),id:crypto.randomUUID(),
}))))
export const practice=computed(()=>local.value?localMeditation.value:demoMeditation.value)
export async function commitMeditation(action:MeditationAction,base:ReturnType<typeof planBaseline>,mutation:string){
  const conflict='Данные изменились в другой вкладке. Проверьте записи и повторите.'
  if(base.isLocal!==local.value)throw Error(conflict)
  if(!local.value){
    demoMeditation.value=applyMeditation(demoMeditation.value,action,localDate())
    return
  }
  return commitRevision(()=>meditation(action,base.version,mutation),conflict)
}

const demoOcd=shallowRef(parseOcd([35,null,82,12,64,20,0,42,87,15,25,10,0,55,30,70,0,20].flatMap((score,i)=>
  score===null?[]:[{id:crypto.randomUUID(),date:shift(today.value,-i),score}])))
export const ratings=computed(()=>local.value?localOcd.value:demoOcd.value)
export async function commitOcd(action:OcdAction,base:ReturnType<typeof planBaseline>,mutation:string){
  const conflict='Данные изменились в другой вкладке. Проверьте оценку и повторите.'
  if(base.isLocal!==local.value)throw Error(conflict)
  if(!local.value){
    demoOcd.value=applyOcd(demoOcd.value,action,localDate())
    return
  }
  return commitRevision(()=>ocd(action,base.version,mutation),conflict)
}
