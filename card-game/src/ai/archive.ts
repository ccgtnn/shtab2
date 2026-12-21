import type {Review} from './replay.ts'
import {archetypes} from '../domain/factions.ts'
import {validate,type Model} from './model.ts'
export type Report={label:string,opponent:string,w:number,l:number,d:number,byDeck:Record<string,number[]>,seed:number,budget:number,thinking:number,decisions:number}
export type Entry={id:string,model:Model}
export type Comparison={better:number,worse:number,tied:number,margin:number,p:number,rivals:number}
export type Round={seed:number,scores:number[],against:Comparison[]}
export type LessonStats={total:number,before:number,after:number,accepted:boolean}
export type Selection={lessons?:LessonStats,path:string,candidate:string,incumbent?:string,budget:number,rounds:Round[],promoted:boolean}

export type League={code:number,budget:number,players:{path:string,id?:string}[],matches:{a:number,b:number,seed:number,scores:number[]}[]}
export type Archive={reviews?:Review[],leagues?:League[],champions?:Record<string,string>,selections?:Selection[],nextSeed?:number,models:Entry[],history:Report[],games:number,positions:number}
export const empty=():Archive=>({models:[],history:[],games:0,positions:0})
export async function archive(save?:Archive){
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
    const r=indexedDB.open('voidbreakers.ai.1',1)
    r.onupgradeneeded=()=>r.result.createObjectStore('lab')
    r.onsuccess=()=>resolve(r.result)
    r.onerror=()=>reject(r.error)
  })
  try{
    return await new Promise<Archive>((resolve,reject)=>{
      const tx=db.transaction('lab',save?'readwrite':'readonly')
      const store=tx.objectStore('lab')
      const request=save?store.put(save,'state'):store.get('state')
      tx.onabort=()=>reject(tx.error)
      tx.oncomplete=()=>resolve(save??request.result??empty())
    })
  }finally{db.close()}
}
export async function loadArchive(){
  const state=await archive()
  state.models=state.models.filter(e=>{
    try{e.model=validate(e.model);return true}catch{return false}
  })
  return state
}
export function title(entry?:Entry){
  if(!entry)return 'Тактический ИИ'
  const {path,generation}=entry.model
  const label=path?archetypes[path as keyof typeof archetypes]:'Общая'
  return label+' · П'+generation+' · №'+entry.id
}
export function latest(entries:Entry[],path:string){
  return entries.reduce<Entry|undefined>((best,e)=>e.model.path===path&&
    (!best||e.model.generation>=best.model.generation)?e:best,undefined)
}
