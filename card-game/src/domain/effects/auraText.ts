import {multiplied,sides} from './modifiers.ts'
import type {Aura} from '../cards.ts'
import {auraTargets} from '../abilityBuilder.ts'

export function auraText(a:Aura){
  if(a.kind==='multiply')return 'Пока источник на поле, '+multiplied[a.effect]+' ('+sides[a.side]+') ×'+a.factor+'.'
  const recipients=(a.kind==='beastCharge'||a.kind==='otherBeasts')?
    (a.target==='all'?'существа':auraTargets[a.target??'beast']):''
  const who=(a.kind==='otherBeasts'?a.self:a.kind==='beastCharge'&&a.self!==false)?'Ваши ':'Другие ваши '
  return a.kind==='void'?'Другие ваши Порождения получают +'+a.attack+'/+'+a.health+'. Ваш герой неуязвим.':
    a.kind==='tax'?'Вражеские заклинания стоят на '+a.amount+' маны больше.':
    a.kind==='discount'?'Ваши заклинания стоят на '+a.amount+' маны меньше, но не меньше 1.':
    a.kind==='neighbors'?'Соседние существа получают +'+a.attack+' к атаке.':
    a.kind==='otherBeasts'?who+recipients+' получают +'+a.attack+(a.health?'/+'+a.health:' к атаке')+(a.rush?' и натиск':'')+'.':who+recipients+' обладают Рывком.'
}
