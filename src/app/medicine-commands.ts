import { computed, shallowRef } from 'vue'
import type { JournalContext } from './journal-context'
import {archiveMedicine,createMedicine,reviseMedicine,setIntake,type IntakeKey,type Medicine,type MedicineVersion} from '../modules/medicine'
import {sampleMedicine} from './medicine-demo'
import { today } from './calendar'

export function medicineCommands(context: Pick<JournalContext, 'local' | 'localDate' | 'localMedicine' | 'medicine' | 'planBaseline' | 'commitRevision'>) {
  const { local, localDate, localMedicine, medicine, planBaseline, commitRevision } = context
  const demoMedicine=shallowRef(sampleMedicine(today.value))
  const medicineData=computed(()=>local.value?localMedicine.value:demoMedicine.value)
  type MedicineAction=
    | {kind:'create',row:Medicine}
    | {kind:'revise',id:string,version:MedicineVersion}
    | {kind:'archive',id:string}
    | {kind:'mark',key:IntakeKey,taken:boolean}
  async function commitMedicine(a:MedicineAction,base=planBaseline()){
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

  return { medicineData, commitMedicine }
}
