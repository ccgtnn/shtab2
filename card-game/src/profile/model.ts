export const avatars=['007','005','016','028','036','052','060','070'] as const
type Stock=Record<string,number>
export function initialProfile(){
  return {schema:1 as const,name:'Командир',avatar:avatars[0] as typeof avatars[number],
    level:1,xp:0,unseen:[] as string[],cards:{} as Stock,packs:{} as Stock,currencies:{} as Stock,
    stats:{wins:0,losses:0,draws:0}}
}
export type Profile=ReturnType<typeof initialProfile>
export type Result=keyof Profile['stats']
type Snapshot={revision:number,data:Profile}
export interface Profiles{
  read():Promise<Snapshot>
  save(data:Profile,revision:number):Promise<Snapshot>
  seen(cardId:string):Promise<Snapshot>
  record(result:Result):Promise<void>
}

const count=(n:number)=>Number.isSafeInteger(n)&&n>=0
const object=(v:unknown)=>!!v&&typeof v==='object'&&!Array.isArray(v)
function fields(v:object,sample:object){
  return object(v)&&Object.keys(v).length===Object.keys(sample).length&&Object.keys(sample).every(k=>Object.hasOwn(v,k))
}
function stock(v:Stock,key=/^[a-z][a-z0-9_-]{0,63}$/i){
  return object(v)&&Object.entries(v).every(([k,n])=>key.test(k)&&!Object.hasOwn(Object.prototype,k)&&count(n))
}
export const releaseKey=/^VB-B2000(?:00[1-9]|0[1-8]\d|09[0-4])$/
export function parseProfile(raw:string):Profile{
  const p=JSON.parse(raw),base=initialProfile()
  if(p?.schema===1&&!Object.hasOwn(p,'unseen'))p.unseen=[]
  if(!fields(p,base)||p.schema!==1||typeof p.name!=='string'||!p.name.trim()||p.name.length>24||
    !avatars.includes(p.avatar)||!count(p.level)||!p.level||!count(p.xp)||
    !stock(p.cards,releaseKey)||!Array.isArray(p.unseen)||p.unseen.length>94||
    new Set(p.unseen).size!==p.unseen.length||p.unseen.some((id:unknown)=>typeof id!=='string'||!Object.hasOwn(p.cards,id)||!p.cards[id])||!stock(p.packs)||!stock(p.currencies)||
    !fields(p.stats,base.stats)||!stock(p.stats))throw Error('Неверный формат или версия профиля')
  return {...p,name:p.name.trim()}
}

// HUD updates can repeat on resize, including while a write is pending.
export function trackResults(store:Pick<Profiles,'record'>){
  const seen=new WeakSet<object>()
  return async (duel:object,winner:0|1|null|undefined)=>{
    if(winner===undefined||seen.has(duel))return
    seen.add(duel)
    await store.record(winner===null?'draws':winner===0?'wins':'losses')
  }
}
