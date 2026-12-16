import {defaults,loadProfile,type Settings} from './settings.ts'
import {slotSettings,applyToAll} from './field.ts'

type Key=keyof Settings
type Data=ReturnType<typeof loadProfile>
export function editor(data:Data,device:'desktop'|'phone'){
  let selected:number|undefined
  const visible=()=>Array.from({length:2*data.count},(_,i)=>{
    const id=i<data.count?i:7+i-data.count
    return {id,s:slotSettings(id,data.settings,data.edits)}
  })
  let rows=visible()
  function select(id?:number){
    rows=visible()
    selected=rows.find(row=>row.id===id)?.id
  }
  function write(patch:Partial<Settings>,all=false){
    if(selected!==undefined)Object.assign(data.edits[selected]??={},patch)
    else{
      Object.assign(data.settings,patch)
      if(all)for(const key of Object.keys(patch) as Key[])applyToAll(data.edits,key,data.settings)
    }
    select(selected)
  }
  function resetGroup(keys:Key[],all=false){
    const base=defaults(device)
    for(const key of keys){
      if(selected!==undefined)delete data.edits[selected]?.[key]
      else{
        Object.assign(data.settings,{[key]:base[key]})
        if(all)for(const edit of Object.values(data.edits))delete edit[key]
      }
    }
    select(selected)
  }
  return {
    data,select,write,resetGroup,
    get selected(){return selected},
    get current(){return rows.find(row=>row.id===selected)?.s??data.settings},
    get bulk(){return rows[0].s},
    mixed:(key:Key)=>rows.some(row=>row.s[key]!==rows[0].s[key]),
    resetSlot(){
      if(selected!==undefined)delete data.edits[selected]
      select(selected)
    }
  }
}
