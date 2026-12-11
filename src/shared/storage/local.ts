import Dexie, {type Table} from 'dexie'
interface RecordSet<T> {id:string; version:number; updatedAt:string; mutation:string; data:T}
export function localStore<T>(name:string){
  const db=new Dexie(name)
  db.version(1).stores({records:'id'})
  const table:Table<RecordSet<T>,string>=db.table('records')
  const channel=typeof BroadcastChannel==='function'?new BroadcastChannel(name):null
  const read=()=>table.get('active')
  async function replace(data:T, version:number, mutation:string){
    const result=await db.transaction('rw',table,async()=>{
      const old=await read()
      if(old?.mutation===mutation)return old.version
      if((old?.version??0)!==version)throw Error('conflict')
      await table.put({id:'active',version:version+1,updatedAt:new Date().toISOString(),mutation,data})
      return version+1
    })
    channel?.postMessage(result)
    return result
  }
  return {read,replace,channel}
}
