import {tacticalFields,tacticalInputs} from './inputs.ts'
import {prioritize,validateExamples,type Example,type Evaluation} from './priorities.ts'
import type {Match} from '../arena/match.ts'
import {playDecks,shuffleSource} from '../release/duelDecks.ts'

const rules='VB-0.16.18'
const paths=['hounds','mammoths','ice','flame','genesis','memory']
const ids=playDecks([]).map(d=>d.id)
const added=ids.filter(id=>!paths.includes(id))
const fields='hp armor attack frozen mana maximum powerUsed cards pile fatigue weapon durability units damage health shields guards poison frozenUnits wind rebirth drain'.split(' ')
const legacy=['bias','turn',...paths,...['self','other'].flatMap(s=>fields.map(f=>s+'.'+f)),
  'secrets','affordable','spells','creatures','averageCost']
const previous=[...legacy,...added]
export const schema=[...previous,...tacticalFields]
export const hidden=32
export type Model={examples?:Example[],path?:string,rules:string,schema:string[],generation:number,w:number[],v:number[]}
export type Preference={preferred:number[],other:number[]}
export type Sample={x:number[],y:number,pair?:Preference,corrected?:boolean}
export function initial(path?:string):Model{
  const random=shuffleSource('1100')!
  return {rules,schema,...(path?{path}:{}),generation:0,w:Array.from({length:schema.length*hidden},()=>random()*.32-.16),v:Array(hidden+1).fill(0)}
}
export function validate(data:unknown):Model{
  const m=data as Model
  const ok=(v:number[],n:number)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<100)
  // Append zero rows so existing weights retain their indices and predictions.
  const old=m?.rules==='VB-0.11.0'&&m.path===undefined?legacy:m?.rules==='VB-0.16.0'?previous:undefined
  if(old&&JSON.stringify(m.schema)===JSON.stringify(old)&&ok(m.w,old.length*hidden)){
    if(m.examples!==undefined)validateExamples(m.examples,old.length)
    return validate({...m,rules,schema,w:[...m.w,...Array((schema.length-old.length)*hidden).fill(0)]})
  }
  if(m?.rules!==rules||m.path!==undefined&&!ids.includes(m.path)||JSON.stringify(m.schema)!==JSON.stringify(schema)||!Number.isSafeInteger(m.generation)||
     m.generation<0||m.generation>1e8||!ok(m.w,schema.length*hidden)||!ok(m.v,hidden+1))
    throw Error('Несовместимая версия правил, признаки или веса модели')
  if(m.examples!==undefined&&!m.path)throw Error('Для примеров нужен архетип')
  const extra=m.examples===undefined?{}:{examples:validateExamples(m.examples,schema.length,previous.length)}
  return {rules,schema,...extra,...(m.path?{path:m.path}:{}),generation:m.generation,w:m.w,v:m.v}
}
// Always encode the active seat's observation. Only the bot's own deck profile is supplied.
export function features(g:Match,path:string){
  const a=g.arena,d=g.duel!
  const x=[1,d.turn/60,...paths.map(id=>Number(id===path))]
  for(const side of [0,1] as const){
    const p=side?d.rival:d.active,h=side?a.enemyHero:a.ownHero
    const gear=g.gear.slot(p.seat),state=g.states.get(h),row=a.row(side)
    const stats=row.map(id=>a.effective(id))
    x.push(a.shown[h]/30,(state.armor??0)/15,a.power(h)/10,Number(!!state.freeze),
      p.hand.mana/10,p.maximum/10,Number(!!p.powerUsed),p.hand.cards.length/10,p.remaining/30,p.fatigue/10,
      (gear?.weapon.attack??0)/10,(gear?.remaining??0)/5,row.length/7,
      row.reduce((n,i)=>n+a.power(i),0)/30,row.reduce((n,i)=>n+a.shown[i],0)/30)
    for(const key of ['divine','taunt','poison','freeze','windfury','rebirth','lifesteal'] as const)
      x.push(stats.filter(s=>s[key]).length/7)
  }
  const hand=g.hand.cards
  x.push(g.secrets.count(a.ownHero)/5,hand.filter(i=>g.hand.cost(i.card)<=g.hand.mana).length/10,
    hand.filter(i=>i.card.kind==='spell').length/10,hand.filter(i=>i.card.kind==='creature').length/10,
    hand.reduce((n,i)=>n+g.hand.cost(i.card),0)/Math.max(1,hand.length)/10)
  return x.concat(added.map(id=>Number(id===path)),tacticalInputs(g))
}
// The same dense tanh and sigmoid layers as the worker, without loading TensorFlow into PvE.
export function predict(m:Model,x:number[]){
  let z=m.v[hidden]
  for(let j=0;j<hidden;j++){
    let sum=0
    for(let i=0;i<x.length;i++)sum+=x[i]*m.w[i*hidden+j]
    z+=Math.tanh(sum)*m.v[j]
  }
  return 1/(1+Math.exp(-z))
}
export function adjustment(model:Model|null,path:string){
  if(!model||model.path&&model.path!==path)return
  const bonus:Evaluation=g=>12*(predict(model,features(g,path))-.5)
  const examples=model.examples
  if(examples?.length)bonus.prioritize=(g,moves)=>prioritize(examples,g,features(g,path),moves)
  return bonus
}
