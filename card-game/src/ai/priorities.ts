import type {Match} from '../arena/match.ts'
import type {Action} from './simulator.ts'
import {pressure} from './continuations.ts'

export type Example={x:number[],move:string}
export type Evaluation=((g:Match)=>number)&{prioritize?:(g:Match,moves:Action[])=>void}
export const capacity=64

// Match by mechanics, not card identity. Board and hand IDs only resolve visible objects.
export function signature(g:Match,m:Action){
  const a=g.arena
  function unit(id:number){
    if(id===a.enemyHero)return 'enemy'
    if(id===a.ownHero)return 'own'
    if(id<0)return '-'
    const s=a.effective(id)
    return [a.row(0).includes(id),a.power(id),a.shown[id],!!s.taunt,!!s.divine,!!s.windfury].join(',')
  }
  const target='to' in m?unit(m.to):'-'
  if(m.kind==='attack')return 'attack:'+unit(m.id)+':'+target
  if(m.kind==='power')return 'power:'+target
  const c=g.hand.cards.find(item=>item.id===m.id)!.card
  const effects=c.recipe?.effects.flatMap(e=>e.steps.map(s=>'action' in s?s.action:'effect'))
  const traits=c.kind==='creature'?Object.keys(c.abilities??{}).sort():[]
  return [m.kind,g.hand.cost(c),c.kind==='spell'?0:c.attack,c.kind==='creature'?c.health:0,
    traits.join(','),effects?.join(','),target,m.kind==='summon'?m.slot:''].join(':')
}

export function context(g:Match,x:number[]){
  return [...x,pressure(g)/10,g.arena.row(0).filter(id=>g.canAttack(id)).length/7]
}

// Nearest observed example within a bounded Euclidean radius. Only move a
// legal action to the front. The simulator still has to evaluate it normally.
export function prioritize(examples:Example[],g:Match,x:number[],moves:Action[]){
  if(moves.length<2)return
  const input=context(g,x)
  let best=.16,choice=''
  for(const e of examples){
    let distance=0
    // Imported demonstrations have no tactical suffix. Preserve their original
    // distance, including the two context values at the end of each vector.
    const n=e.x.length-2
    for(let i=0;i<n&&distance<=best;i++)distance+=(input[i]-e.x[i])**2
    distance+=(input[x.length]-e.x[n])**2
    distance+=(input[x.length+1]-e.x[n+1])**2
    if(distance<=best){best=distance;choice=e.move}
  }
  if(!choice)return
  const index=moves.findIndex(m=>signature(g,m)===choice)
  if(index>0)moves.unshift(...moves.splice(index,1))
}

export function validateExamples(data:unknown,size:number,previous=size){
  if(!Array.isArray(data)||data.length>capacity)throw Error('Некорректное число примеров')
  return data.map(({x,move}):Example=>{
    if(!Array.isArray(x)||(x.length!==size+2&&x.length!==previous+2)||!x.every(v=>Number.isFinite(v)&&Math.abs(v)<100)||
       typeof move!=='string'||!move.length||move.length>512)throw Error('Некорректный пример')
    return {x,move}
  })
}
