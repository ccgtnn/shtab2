import {creationText,templates} from './creation.ts'
import {priceText,validDelta} from './price.ts'

export type Trap={action:'secret',target:'free',amount?:never}&(
  {mode:'redirect'|'copy'}|{mode:'return',delta:number}|{mode:'repel',delta:number}|{mode:'ambush'|'interpose',template:string}|{mode:'snare',damage:number})
export const traps={guard:'Защита героя',redirect:'Перенаправление атаки',copy:'Копия карты',
  snare:'Урон атакующему героя',interpose:'Защитник героя',
  return:'Возврат цели атаки',ambush:'Призыв в ответ на существо'}

export function validTrap(s:Record<string,unknown>){
  const n=Object.keys(s).length
  if(s.target!=='free')return false
  if(s.mode==='return'||s.mode==='repel')return n===4&&validDelta(s.delta)
  if(s.mode==='snare')return n===4&&typeof s.damage==='number'&&Number.isInteger(s.damage)&&s.damage>=1&&s.damage<=99
  if(s.mode==='ambush'||s.mode==='interpose')return n===4&&typeof s.template==='string'&&Object.hasOwn(templates,s.template)
  return n===3&&(s.mode==='redirect'||s.mode==='copy')
}
export function trapText(s:Trap){
  switch(s.mode){
    case 'copy':return 'секрет. Когда противник разыгрывает карту, добавьте её копию в свою руку'
    case 'redirect':return 'секрет. При атаке на ваше существо перенаправьте удар на случайное другое существо на стороне атакующего'
    case 'repel':return 'секрет. Когда существо атакует вашего героя, верните нападающего в руку владельца'+(s.delta?'. Оно '+priceText(s.delta):'')
    case 'return':return 'секрет. При атаке на ваше существо верните его в руку'+(s.delta?'. Оно '+priceText(s.delta):'')
    case 'snare':return 'секрет. Когда существо атакует вашего героя, нанесите ему '+s.damage+' урона до удара'
    case 'interpose':return 'секрет. Когда существо атакует вашего героя, '+creationText({action:'create',target:'free',zone:'board',amount:1,token:templates[s.template]})+' и перенаправьте на него атаку, если есть место'
    case 'ambush':{
      const t=templates[s.template]
      return 'секрет. Когда противник разыгрывает существо, '+creationText({action:'create',target:'free',zone:'board',amount:1,token:t})
    }
  }
}
