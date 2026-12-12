import { computed, shallowRef } from 'vue'
import type { Baseline, JournalContext } from './journal-context'
import {applyOcd,parseOcd,type Action as OcdAction} from '../modules/ocd'
import {applyMeditation,parseMeditation,type Action as MeditationAction} from '../modules/meditation'
import { today } from './calendar'
import { shift } from '../shared/calendar'

export function practiceCommands(context: Pick<JournalContext, 'local' | 'localDate' | 'localMeditation' | 'localOcd' | 'meditation' | 'ocd' | 'commitRevision'>) {
  const { local, localDate, localMeditation, localOcd, meditation, ocd, commitRevision } = context
  const demoMeditation=shallowRef(parseMeditation([5,10,5].map((minutes,i)=>({
    minutes,date:shift(today.value,-2*i),id:crypto.randomUUID(),
  }))))
  const practice=computed(()=>local.value?localMeditation.value:demoMeditation.value)
  async function commitMeditation(action:MeditationAction,base:Baseline,mutation:string){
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
  const ratings=computed(()=>local.value?localOcd.value:demoOcd.value)
  async function commitOcd(action:OcdAction,base:Baseline,mutation:string){
    const conflict='Данные изменились в другой вкладке. Проверьте оценку и повторите.'
    if(base.isLocal!==local.value)throw Error(conflict)
    if(!local.value){
      demoOcd.value=applyOcd(demoOcd.value,action,localDate())
      return
    }
    return commitRevision(()=>ocd(action,base.version,mutation),conflict)
  }

  return { practice, commitMeditation, ratings, commitOcd }
}
