import {legacy,validate,type Model} from './model.ts'
export type Report={label:string,opponent:string,w:number,l:number,d:number,byDeck:Record<string,number[]>,seed:number,budget:number,thinking:number,decisions:number}
export type Entry={id:string,model:Model}
export type Archive={models:Entry[],history:Report[],games:number,positions:number}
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
    try{validate(e.model);return true}catch{return false}
  })
  return state
}
export const title=(entry?:Entry)=>entry?'Поколение '+entry.model.generation+' · '+entry.id+(entry.model.rules===legacy?' · прежняя схема':''):'Тактический ИИ'
