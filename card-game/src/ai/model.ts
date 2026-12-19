import type {Match} from '../arena/match.ts'
import {profile,profileKeys,strategy,keys,handLinks,type Profile} from './profile.ts'
import {shuffleSource,type DuelDeck} from '../release/duelDecks.ts'

const rules='VB-0.13.6'
export const legacy='VB-0.11.0'
const paths=['hounds','mammoths','ice','flame','genesis','memory']
const fields='hp armor attack frozen mana maximum powerUsed cards pile fatigue weapon durability units damage health shields guards poison frozenUnits wind rebirth drain'.split(' ')
const common=[...['self','other'].flatMap(s=>fields.map(f=>s+'.'+f)),
  'secrets','affordable','spells','creatures','averageCost']
export const legacySchema=['bias','turn',...paths,...common]
export const schema=['bias','turn',...profileKeys.map(k=>'deck.'+k),...keys.map(k=>'hand.pair.'+k),...common]
export const hidden=32
export type Model={rules:string,schema:string[],generation:number,w:number[],v:number[]}
export type Sample={x:number[],y:number}
export function initial():Model{
  const random=shuffleSource('1100')!
  return {rules,schema,generation:0,w:Array.from({length:schema.length*hidden},()=>random()*.32-.16),v:Array(hidden+1).fill(0)}
}
export function validate(data:unknown):Model{
  const m=data as Model
  const ok=(v:number[],n:number)=>Array.isArray(v)&&v.length===n&&v.every(x=>Number.isFinite(x)&&Math.abs(x)<100)
  const expected=m?.rules===legacy?legacySchema:schema
  if((m?.rules!==rules&&m?.rules!==legacy)||JSON.stringify(m.schema)!==JSON.stringify(expected)||!Number.isSafeInteger(m.generation)||
     m.generation<0||m.generation>1e8||!ok(m.w,expected.length*hidden)||!ok(m.v,hidden+1))
    throw Error('Несовместимая версия правил, признаки или веса модели')
  return {rules:m.rules,schema:expected,generation:m.generation,w:m.w,v:m.v}
}
// Always encode the active seat's observation. Only the bot's own deck profile is supplied.
export function features(g:Match,deck:Profile|string){
  const a=g.arena,d=g.duel!
  const input=typeof deck==='string'?paths.map(id=>Number(id===deck)):profileKeys.map(k=>deck[k]).concat(handLinks(g))
  const x=[1,d.turn/60,...input]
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
  return x
}
// The same dense tanh and sigmoid layers as the worker, without loading TensorFlow into PvE.
export function predict(m:Model,x:number[]){
  if(x.length!==m.schema.length)throw Error('Неверное число признаков')
  let z=m.v[hidden]
  for(let j=0;j<hidden;j++){
    let sum=0
    for(let i=0;i<x.length;i++)sum+=x[i]*m.w[i*hidden+j]
    z+=Math.tanh(sum)*m.v[j]
  }
  return 1/(1+Math.exp(-z))
}
// Keep the original model intact. New deck inputs start neutral on continued training.
export function upgrade(m:Model){
  if(m.rules!==legacy)return m
  const w=schema.flatMap(name=>{
    const i=legacySchema.indexOf(name)
    return i<0?Array<number>(hidden).fill(0):m.w.slice(i*hidden,(i+1)*hidden)
  })
  return {rules,schema,generation:m.generation,w,v:m.v.slice()}
}
export function adjustment(model:Model|null,deck:DuelDeck,p=profile(deck.cards)){
  const input=model?.rules===legacy?deck.id:p
  return (g:Match)=>strategy(g,p)+(model?12*(predict(model,features(g,input))-.5):0)
}
