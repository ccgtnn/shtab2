import { computed, shallowRef } from 'vue'
import type { Baseline, JournalContext } from './journal-context'
import {home,strength,type Session,type HomeSet} from '../modules/workouts'
import {demoExercises} from './home-view'
import { today } from './calendar'

export function workoutCommands(context: Pick<JournalContext, 'local' | 'localDate' | 'localWorkouts' | 'workouts' | 'commitRevision'>) {
  const { local, localDate, localWorkouts, workouts, commitRevision } = context
  const demoWorkouts=shallowRef(demoExercises(today.value))
  const exercises=computed(()=>local.value?localWorkouts.value:demoWorkouts.value)
  async function commitHome(kind:'create'|'edit'|'remove'|'restore',row:HomeSet,baseline:Baseline,mutation:string=crypto.randomUUID()){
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

  async function commitStrength(kind:'create'|'edit'|'remove'|'restore',row:Session,baseline:Baseline){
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

  return { exercises, commitHome, commitStrength }
}
