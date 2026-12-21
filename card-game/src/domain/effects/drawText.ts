import {tribes} from '../abilityBuilder.ts'
import {schools} from '../factions.ts'
import {priceText} from './price.ts'
import type {DrawStep} from './model.ts'

// Stable release IDs distinguish spells from legacy creatures with the same name.
export const bonusSpells={'VB-B2000022':'Ледяной осколок','VB-B2000021':'Иней','VB-B2000043':'Ледяное копьё','VB-B2000042':'Огненная сфера'}

export function drawText(s:DrawStep){
  const n=s.amount
  const noun=(one:string,few:string,many:string)=>n%100>=11&&n%100<=14?many:n%10===1?one:n%10>=2&&n%10<=4?few:many
  if(s.target==='search'){
    const what=s.kind==='spell'?noun('заклинание','заклинания','заклинаний'):
      s.kind==='creature'?noun('существо','существа','существ'):
      s.kind==='weapon'?noun('карту оружия','карты оружия','карт оружия'):noun('карту','карты','карт')
    const tribe=s.tribe?' типа «'+tribes[s.tribe]+'»':''
    const school=s.school==='distinct'?(n===1?' любой школы':' разных школ'):
      s.school==='none'?' без школы':s.school?' школы «'+schools[s.school]+'»':''
    const cost=s.cost?' стоимостью '+s.cost.value+({min:' или больше',max:' или меньше',equal:''}[s.cost.op]):''
    const price=s.delta?'. '+(n===1?'Взятая карта':'Каждая взятая карта')+' '+priceText(s.delta):''
    const random=noun(s.kind==='any'||s.kind==='weapon'?'случайную ':'случайное ','случайных ','случайных ')
    return 'возьмите '+n+' '+(s.random?random:'')+what+tribe+school+cost+price
  }
  const bonus=s.target==='deck'&&s.frozenBonus?'. Если есть замороженный противник, получите «'+bonusSpells[s.frozenBonus]+'»':''
  return 'возьмите '+n+' '+(s.target==='spellDeck'?noun('заклинание','заклинания','заклинаний'):
    noun('карту','карты','карт')+(s.target==='expensiveDeck'?' стоимостью 5 или больше':''))+bonus
}
