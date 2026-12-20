import {validDelta} from './price.ts'
import type {Filter} from './model.ts'

export const operations={
  setPower:'Установить атаку',unitBuff:'Усилить, если цель — существо',
  attack:'Прибавка к атаке',shield:'Дать божественный щит',
  returnHand:'Вернуть в руку того, кто им управляет',
  burn:'Наложить горение',extinguish:'Снять горение',damage:'Урон',area:'Урон всем существам',heal:'Лечение цели',restore:'Лечение своего героя',
  allies:'Лечение союзных существ',health:'Прибавка к здоровью',armor:'Получить броню',spend:'Потратить броню',draw:'Взять карты'
}
export const sources={
  burn:'Уровни горения цели',previous:'Результат предыдущего шага',armor:'Броня героя',enemies:'Число вражеских существ',
  allies:'Число союзных существ',base:'Базовое здоровье цели',max:'Максимальное здоровье цели',
  hp:'Текущее здоровье цели',missing:'Недостающее здоровье цели',attack:'Атака цели'
}
export const guards={
  outnumbered:'У противника больше существ',positive:'Предыдущий результат больше нуля',
  burning:'Цель горит',full:'У цели полное здоровье',wounded:'Цель ранена',frozen:'Цель заморожена'
}
export type Source=keyof typeof sources
export type Formula={from:Source,factor:number,cap?:number}
export const scopes={target:'Выбранная цель',neighbors:'Соседи цели',enemies:'Все вражеские существа'}
export type Operation={scope?:keyof typeof scopes,op:keyof typeof operations,amount:number|Formula,when?:keyof typeof guards}
export type Sequence={action:'sequence',target:'free'|'chosenUnit'|'chosenCharacter',filter?:Filter,steps:Operation[]}
export type Values=Record<Source,number>&{frozen:boolean}

export function enabled(when:Operation['when'],v:Values){
  switch(when){
    case 'positive':return v.previous>0
    case 'outnumbered':return v.enemies>v.allies
    case 'burning':return v.hp>0&&v.burn>0
    case 'full':return v.hp>0&&v.hp===v.max
    case 'wounded':return v.hp>0&&v.hp<v.max
    case 'frozen':return v.hp>0&&v.frozen
    default:return true
  }
}
export function evaluate(amount:Operation['amount'],v:Values){
  if(typeof amount==='number')return amount
  return Math.min(amount.cap??Infinity,v[amount.from]*amount.factor)
}

export const scoped=(op:Operation['op'])=>op==='damage'||op==='burn'||op==='extinguish'
export const usesTarget=(op:Operation['op'])=>op==='setPower'||op==='unitBuff'||op==='attack'||op==='shield'||op==='returnHand'||scoped(op)||op==='heal'||op==='health'
export function available(target:Sequence['target'],i:number){
  const unit=target==='chosenUnit',aim=target!=='free'
  const ops={...operations} as Partial<typeof operations>
  const values={...sources} as Partial<typeof sources>
  const checks={...guards} as Partial<typeof guards>
  if(!i){delete values.previous;delete checks.positive}
  if(!unit){delete ops.setPower;delete ops.attack;delete ops.shield;delete ops.returnHand;delete ops.health;delete values.base;delete values.attack}
  if(!aim){
    delete ops.unitBuff;delete ops.heal;delete values.burn;delete checks.burning
    delete checks.full;delete checks.wounded;delete checks.frozen
    delete values.hp;delete values.max;delete values.missing
  }
  return {ops,values,checks}
}
export function validOperations(target:Sequence['target'],list:unknown):list is Operation[]{
  const number=(v:unknown)=>typeof v==='number'&&Number.isInteger(v)&&v>0&&v<=99
  if(!Array.isArray(list)||!list.length||list.length>8)return false
  return list.every((s,i)=>{
    if(!s||typeof s!=='object'||Array.isArray(s)||!Object.keys(s).every(k=>['op','amount','when','scope'].includes(k)))return false
    const {ops,values,checks}=available(target,i)
    if(typeof s.op!=='string'||!Object.hasOwn(ops,s.op))return false
    if('scope' in s&&(!scoped(s.op)||typeof s.scope!=='string'||!Object.hasOwn(scopes,s.scope)))return false
    if(target==='free'&&scoped(s.op)&&s.scope!=='enemies')return false
    if('when' in s&&(typeof s.when!=='string'||!Object.hasOwn(checks,s.when)))return false
    if(s.op==='shield')return s.amount===1
    if(s.op==='returnHand')return validDelta(s.amount)
    const a=s.amount
    return number(a)||s.op!=='draw'&&!!a&&typeof a==='object'&&!Array.isArray(a)&&
      Object.keys(a).every(k=>['from','factor','cap'].includes(k))&&typeof a.from==='string'&&
      Object.hasOwn(values,a.from)&&number(a.factor)&&(!('cap' in a)||number(a.cap))
  })
}
