import {creationText,templates} from './creation.ts'
import {priceText,validDelta} from './price.ts'

export type Trap={action:'secret',target:'free',amount?:never}&(
  {mode:'redirect'|'copy'}|{mode:'return',delta:number}|{mode:'ambush',template:string})
export const traps={guard:'Защита героя',redirect:'Перенаправление атаки',copy:'Копия карты',
  return:'Возврат цели атаки',ambush:'Призыв в ответ на существо'}

export function validTrap(s:Record<string,unknown>){
  const n=Object.keys(s).length
  if(s.target!=='free')return false
  if(s.mode==='return')return n===4&&validDelta(s.delta)
  if(s.mode==='ambush')return n===4&&typeof s.template==='string'&&Object.hasOwn(templates,s.template)
  return n===3&&(s.mode==='redirect'||s.mode==='copy')
}
export function trapText(s:Trap){
  switch(s.mode){
    case 'copy':return 'секрет. Когда противник разыгрывает карту, добавьте её копию в свою руку'
    case 'redirect':return 'секрет. При атаке на ваше существо перенаправьте удар на случайное другое существо на стороне атакующего'
    case 'return':return 'секрет. При атаке на ваше существо верните его в руку'+(s.delta?'. Оно '+priceText(s.delta):'')
    case 'ambush':{
      const t=templates[s.template]
      return 'секрет. Когда противник разыгрывает существо, '+creationText({action:'create',target:'free',zone:'board',amount:1,token:t})
    }
  }
}
