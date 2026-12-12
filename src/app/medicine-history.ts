import {
  archiveMedicine,createMedicine,parseMedicineData,reviseMedicine,setIntake,
  type IntakeKey,type Medicine,type MedicineData,type MedicineVersion,
} from '../modules/medicine'

export const emptyMedicine=():MedicineData=>({medicines:[],marks:[]})

// Only the domain's deeply frozen results can bypass a second parse.
// JSON and IndexedDB always return new objects.
const verified=new WeakSet<MedicineData>()
function remember(data:MedicineData){
  verified.add(data)
  return data
}
export function validateMedicine(input:unknown){
  if(verified.has(input as MedicineData))return input as MedicineData
  return remember(parseMedicineData(input))
}

type Write={version:number,mutation:string}
interface Store<S>{
  read():Promise<{version:number,data:S}|undefined>
  update(transform:(raw:S|undefined)=>S,version:number,mutation:string):Promise<number>
}

export function medicineRepository<S extends {medicine:MedicineData}>(
  store:Store<S>,empty:()=>S,currentDate:()=>string,
){
  function update(change:(data:MedicineData,today:string)=>MedicineData,write:Write){
    return store.update(raw=>{
      const data=raw??empty()
      const next=change(data.medicine,currentDate())
      // setIntake can return the raw input unchanged for an already applied mark.
      return next===data.medicine?data:{...data,medicine:remember(next)}
    },write.version,write.mutation)
  }
  return {
    async read(){
      const record=await store.read()
      return {version:record?.version??0,...validateMedicine(record?record.data.medicine:emptyMedicine())}
    },
    create:(row:Medicine,w:Write)=>update((data,today)=>createMedicine(data,row,today),w),
    revise:(id:string,version:MedicineVersion,w:Write)=>update((data,today)=>reviseMedicine(data,id,version,today),w),
    archive:(id:string,w:Write)=>update((data,today)=>archiveMedicine(data,id,today),w),
    setIntake:(key:IntakeKey,taken:boolean,w:Write)=>update((data,today)=>setIntake(data,key,taken,today),w),
  }
}
