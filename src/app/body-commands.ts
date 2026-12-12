import { computed, shallowRef } from 'vue'
import type { Baseline, JournalContext } from './journal-context'
import {applyWeight,type WeightAction} from '../modules/weight'
import {demoWeights} from './weight-view'
import { demoNights } from './demo'
import { sleep, defaultTarget, targetWindow, type Night, type Target } from '../modules/sleep'
import { applyEntry,type EntryAction } from './wellbeing-entry'
import { type Wellbeing } from '../modules/wellbeing'
import { dateKey, shift } from '../shared/calendar'
import { today } from './calendar'

export function bodyCommands(context: Pick<JournalContext, 'local' | 'localDate' | 'localBody' | 'planBaseline' | 'commitActivity'>) {
  const { local, localDate, localBody, planBaseline, commitActivity } = context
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
  const entries=computed(()=>local.value?localBody.value.wellbeing:demoEntries.value)
  async function commitEntry(action:EntryAction,baseline:Baseline){
    const conflict='Данные изменились в другой вкладке. Черновик сохранён в форме. Скопируйте его и откройте запись заново.'
    if(baseline.isLocal!==local.value||baseline.version!==planBaseline().version)throw Error(conflict)
    const now=new Date()
    const change=(rows:readonly Wellbeing[])=>applyEntry(rows,action,dateKey(now),now.toTimeString().slice(0,5))
    if(!local.value){
      demoEntries.value=change(entries.value)
      return
    }
    return commitActivity(({body})=>({body:{...body,wellbeing:change(body.wellbeing)}}),baseline,conflict)
  }

  const demoMass=shallowRef(demoWeights(today.value))
  const measurements=computed(()=>local.value?localBody.value.weight:demoMass.value)
  async function commitWeight(action:WeightAction,baseline:Baseline){
    const conflict='Данные изменились в другой вкладке. Ввод остался в форме. Сверьте запись перед повторной правкой.'
    if(baseline.isLocal!==local.value || baseline.version!==planBaseline().version)throw Error(conflict)
    const date=localDate()
    if(!local.value){
      demoMass.value=applyWeight(demoMass.value,action,date)
      return
    }
    return commitActivity(({body})=>({body:{...body,weight:applyWeight(body.weight,action,date)}}),baseline,conflict)
  }

  const demoSleep=shallowRef(demoNights(today.value))
  const demoWindow=shallowRef<Target>(defaultTarget)
  const nights=computed(()=>local.value?localBody.value.sleep:demoSleep.value)
  const sleepWindow=computed(()=>local.value?localBody.value.target??defaultTarget:demoWindow.value)
  type SleepAction =
    | {kind:'target',target:Target}
    | {kind:'add'|'restore',row:Night}
    | {kind:'edit',row:Night}
    | {kind:'remove',id:string}

  async function commitSleep(action:SleepAction,baseline:Baseline){
    const conflict='Данные изменились в другой вкладке. Откройте форму заново.'
    if(baseline.isLocal!==local.value||baseline.version!==planBaseline().version)throw Error(conflict)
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

  return { entries, commitEntry, measurements, commitWeight, nights, sleepWindow, commitSleep }
}
