import { computed, shallowRef, type Ref } from 'vue'
import type { Baseline, JournalContext } from './journal-context'
import { canEditHabitStatDay } from './habit-stats'
import { emptyBackup, legacyHabitData, legacyHabitIndex, setLegacyHabitValue, type openHistory } from './history-data'
import {
  clearHabitMark,getHabitDay,habitDataSchema,habitRepository,setHabitMark,
  type Habit,type HabitData,type HabitDay,type HabitId,type HabitMark,type HabitScheduleVersion,type LocalDate,
} from '../modules/habits'
import { current, dayAt, days } from './legacy-days'
import { refreshToday, selected, today } from './calendar'

export function habitCommands(context: Pick<JournalContext, 'local' | 'commitActivity'> & {
  habits: ReturnType<typeof openHistory>['habits']
  habitData: Ref<HabitData>
  demoStart: string
  failed: Readonly<Ref<boolean>>
  status: Ref<string>
  enqueueQuick: (action:(base:Baseline)=>Promise<void>)=>Promise<void>
  queued: () => Promise<void>
  saveHabit: (isLocal: boolean, write: () => Promise<void>) => Promise<void>
}) {
  const { local, habits, habitData, demoStart, failed, status, enqueueQuick, commitActivity, queued, saveHabit } = context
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
  const habitsForDisplay=computed<HabitData>(()=>local.value ? habitData.value : demoData.value)

  // The old tracker can create a missing habit and backdate its first schedule.
  // Batch same-turn edits as before, but publish them through the revision guard.
  type Metric = {index:number,date:string,value:number|null,today:string}
  let batch:Metric[]|undefined
  function setMetric(index:number,value:number|null){
    if(index<4 || index>6)return
    if(!local.value){
      demoMarks.value=demoMarks.value.filter(mark=>legacyHabitIndex(mark.habitId)!==index || mark.date!==selected.value)
      current.value.values[index]=value
      return
    }
    const edit={index,value,date:selected.value,today:today.value}
    if(batch){batch.push(edit);return}
    if(current.value.values[index]===value)return
    const edits=[edit]
    batch=edits
    queueMicrotask(()=>{batch=undefined})
    void enqueueQuick(base=>commitActivity(data=>({
      habitData:edits.reduce((habits,e)=>setLegacyHabitValue(habits,e.index,e.date,e.value,e.today),data.habitData),
    }),base,'Данные изменились в другой вкладке. Повторите отметку.')).catch(markFailure)
  }

  function markFailure(e:unknown){
    status.value=e instanceof Error?e.message:'Ошибка отметки'
    return 'failed' as const
  }

  async function markHabitToday(day:HabitDay,value:boolean|number|null,mutation:string=crypto.randomUUID()){
    const now=refreshToday()
    if(day.date!==now)return 'date-changed'
    if(!local.value)return writeDemoMark(day,now,value)
    try{
      await enqueueQuick(base=>commitHabitEditor({kind:'mark',id:day.habit.id,date:day.date,value},base,now,mutation))
      return 'saved'
    }catch(e){return markFailure(e)}
  }

  async function markHabitStatDay(day:HabitDay,value:boolean|number|null,baseline:Baseline){
    const now=refreshToday()
    const habit=habitsForDisplay.value.habits.find(item=>item.id===day.habit.id)
    if(!habit || !canEditHabitStatDay(getHabitDay(habit,habitsForDisplay.value.marks,day.date,now),now)){
      throw Error('Эту дату можно только просматривать.')
    }
    if(baseline.isLocal || local.value){
      await commitHabitEditor({kind:'mark',id:habit.id,date:day.date,value},baseline,now)
      return 'saved'
    }
    return writeDemoMark(day,now,value)
  }

  function writeDemoMark(day:HabitDay,now:LocalDate,value:boolean|number|null){
    if(failed.value)return 'failed'
    const date=day.date
    try{
      const data=habitsForDisplay.value
      const habit=data.habits.find(item=>item.id===day.habit.id)
      if(!habit)throw Error('Привычка недоступна')
      const marks=value===null
        ?clearHabitMark(habit,data.marks,date,now)
        :setHabitMark(habit,data.marks,date,value,now)
      const index=legacyHabitIndex(habit.id)
      if(index!==undefined)dayAt(date).values[index]=value===true?1:value===false?null:value
      demoMarks.value=marks.filter(mark=>mark.value===false || legacyHabitIndex(mark.habitId)===undefined)
      return 'saved'
    }catch(e){return markFailure(e)}
  }

  async function readHabitEditor(){
    if(local.value)await queued()
    const isLocal=local.value
    return {...await (isLocal?habits:demoRepository).read(),isLocal}
  }

  type HabitEdit =
    | {kind:'mark'; id:HabitId; date:LocalDate; value:boolean|number|null}
    | {kind:'create'; habit:Habit}
    | {kind:'replace'; id:HabitId; habit:Habit}
    | {kind:'archive'; id:HabitId; date:LocalDate}
    | {kind:'edit'; id:HabitId; patch:Pick<Habit,'name'|'color'|'iconId'>; schedule?:HabitScheduleVersion}

  async function commitHabitEditor(
    edit:HabitEdit, baseline:Baseline, date:LocalDate, mutation:string=crypto.randomUUID(),
  ){
    if(baseline.isLocal!==local.value)throw Error('Данные изменились в другой вкладке. Откройте форму заново.')
    const repository=baseline.isLocal?habits:demoRepository
    const write={version:baseline.version,mutation}
    return saveHabit(baseline.isLocal, async () => {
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
    })
  }

  return { habitsForDisplay, setMetric, markHabitToday, markHabitStatDay, readHabitEditor, commitHabitEditor }
}
