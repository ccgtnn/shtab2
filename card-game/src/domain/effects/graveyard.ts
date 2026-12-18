import type {Creature,Tribe} from '../cards.ts'
import {tribes} from '../abilityBuilder.ts'

export type GraveEntry={owner:number,card:Creature}
export const graveSides={ally:'Союзники',enemy:'Противники',either:'Обе стороны'}
export const graveOrders={highest:'Самое дорогое',lowest:'Самое дешёвое',latest:'Последнее погибшее',random:'Случайное'}
export type GraveFilter={side:keyof typeof graveSides,order:keyof typeof graveOrders,tribe?:Tribe,minCost?:number,maxCost?:number}

export function validGrave(v:unknown):v is GraveFilter{
  if(!v||typeof v!=='object'||Array.isArray(v))return false
  const f=v as Record<string,unknown>
  const cost=(n:unknown)=>typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<=10
  return Object.keys(f).every(k=>['side','order','tribe','minCost','maxCost'].includes(k))&&
    typeof f.side==='string'&&Object.hasOwn(graveSides,f.side)&&
    typeof f.order==='string'&&Object.hasOwn(graveOrders,f.order)&&
    (!('tribe' in f)||typeof f.tribe==='string'&&Object.hasOwn(tribes,f.tribe))&&
    (!('minCost' in f)||cost(f.minCost))&&(!('maxCost' in f)||cost(f.maxCost))&&
    Number(f.minCost??0)<=Number(f.maxCost??10)
}

export function qualifies({owner,card}:GraveEntry,hero:number,f:GraveFilter){
  return (f.side==='either'||(owner===hero)===(f.side==='ally'))&&(!f.tribe||card.tribe===f.tribe)&&
    (f.minCost===undefined||card.cost>=f.minCost)&&(f.maxCost===undefined||card.cost<=f.maxCost)
}

// Entries are chronological. Equal prices favor the most recent death.
export function selectFallen(entries:readonly GraveEntry[],hero:number,f:GraveFilter,random:()=>number){
  const pool=entries.filter(x=>qualifies(x,hero,f))
  if(!pool.length)return
  if(f.order==='random')return pool[Math.floor(random()*pool.length)].card
  if(f.order==='latest')return pool.at(-1)!.card
  return pool.reduce((a,b)=>(f.order==='highest'?a.card.cost>b.card.cost:a.card.cost<b.card.cost)?a:b).card
}

export function graveText(f:GraveFilter){
  const rank={highest:'самого дорогого',lowest:'самого дешёвого',latest:'последнего',random:'случайного'}
  const side={ally:'союзного ',enemy:'вражеского ',either:''}
  const cost=[f.minCost!==undefined?'от '+f.minCost:'',f.maxCost!==undefined?'до '+f.maxCost:''].filter(Boolean)
  return rank[f.order]+' погибшего '+side[f.side]+'существа'+(f.tribe?' типа «'+tribes[f.tribe]+'»':'')+
    (cost.length?' стоимостью '+cost.join(' ')+' ед. маны':'')
}
