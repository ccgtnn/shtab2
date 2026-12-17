import type {Styles} from './rarityEffects.ts'
import {isMark} from '../scene/creature/marks.ts'
import {active,type Effect} from './sections.ts'
import {powerKey} from '../scene/states/model.ts'
import {defaults,loadProfile,type Settings} from './settings.ts'
import {slotSettings,applyToAll} from './field.ts'

type Key=keyof Settings
type Data=ReturnType<typeof loadProfile> & {byRarity?:Styles}
export function editor(data:Data,device:'desktop'|'phone'){
  const remembered=new Map<number,'A'|'B'|'C'>()
  let selected:number|undefined
  const visible=()=>Array.from({length:2*data.count},(_,i)=>{
    const id=i<data.count?i:7+i-data.count
    return {id,s:slotSettings(id,data.settings,data.edits,data.count,data.byRarity)}
  })
  let rows=visible()
  function select(id?:number){
    rows=visible()
    selected=rows.find(row=>row.id===id)?.id
  }
  function write(patch:Partial<Settings>,all=false){
    if(patch.silence==='off'){
      const before=rows.find(row=>row.id===selected)?.s??data.settings
      if(before.silence!=='off')remembered.set(selected??-1,before.silence)
      if(all)for(const {id,s} of rows)if(s.silence!=='off')remembered.set(id,s.silence)
    }
    if(selected!==undefined)Object.assign(data.edits[selected]??={},patch)
    else{
      Object.assign(data.settings,patch)
      if(all)for(const key of Object.keys(patch) as Key[])applyToAll(data.edits,key,data.settings)
    }
    select(selected)
  }
  function resetGroup(keys:Key[],all=false){
    if(keys.includes('silence')){
      if(all)remembered.clear()
      else remembered.delete(selected??-1)
    }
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
    mixedEffect:(key:Effect)=>key!=='aura'&&rows.some(row=>active(key,row.s)!==active(key,rows[0].s)),
    toggle(key:Effect,all=false){
      const target=all?rows[0].s:rows.find(row=>row.id===selected)?.s??data.settings
      if(key==='aura'){
        write({aura:all?!rows.some(r=>r.s.aura):!target.aura},all)
        return
      }
      if(key==='taunts'||key==='silence'){
        const on=all?rows.every(r=>active(key,r.s)):active(key,target)
        if(key==='taunts')write({taunt:on?'none':'active'},all)
        else if(!on&&all){
          const fallback=data.settings.silence==='off'?remembered.get(-1)??'A':data.settings.silence
          for(const {s,id} of rows){
            const chain=s.silence==='off'?remembered.get(id)??fallback:s.silence
            if(chain!==fallback||data.edits[id]?.silence==='off')Object.assign(data.edits[id]??={},{silence:chain})
          }
          write({silence:fallback})
        }else write({silence:on?'off':remembered.get(selected??-1)??'A'},all)
        return
      }
      if(key==='windfury'||key==='cloak'||isMark(key)){
        write({[key]:all?rows.some(r=>!r.s[key]):!target[key]},all)
        return
      }
      const power=powerKey(key)
      const enabled=all?rows.some(r=>!r.s[key]||!r.s[power]):!target[key]||!target[power]
      const patch:Partial<Settings>={[key]:enabled}
      if(enabled&&all){
        if(!data.settings[power])data.settings[power]=defaults(device)[power]
        for(const edit of Object.values(data.edits))if(edit[power]===0)delete edit[power]
      }else if(enabled&&!target[power])patch[power]=defaults(device)[power]
      write(patch,all)
    },
    get selected(){return selected},
    get current(){return rows.find(row=>row.id===selected)?.s??data.settings},
    get bulk(){return {...rows[0].s,aura:rows.some(r=>r.s.aura)}},
    mixed:(key:Key)=>key!=='aura'&&rows.some(row=>row.s[key]!==rows[0].s[key]),
    resetSlot(){
      if(selected!==undefined){remembered.delete(selected);delete data.edits[selected]}
      select(selected)
    }
  }
}
