import {frostScopes,type FrostGroup} from '../domain/effects/frostGroup.ts'
import type {SchoolPrice} from '../domain/effects/schoolPrice.ts'
import {schools} from '../domain/factions.ts'
import type {Controls} from './recipeControls.ts'

export function frostFields(ui:Controls,s:FrostGroup){
  ui.pick('Кого заморозить',frostScopes,s.scope,value=>{
    s.scope=value as FrostGroup['scope']
    if(s.scope==='units'&&s.limit===8)s.limit=7
  })
  ui.pick('Выбор целей',{all:'Все подходящие',random:'Случайные без повторов'},s.limit?'random':'all',v=>{
    if(v==='all')delete s.limit
    else s.limit=3
  })
  if(s.limit)ui.number('Максимум целей',s.limit,n=>s.limit=n,1,s.scope==='units'?7:8)
  ui.pick('Если цель уже заморожена',{keep:'Оставить замороженной',damage:'Нанести урон'},s.frozenDamage?'damage':'keep',v=>{
    if(v==='keep')delete s.frozenDamage
    else s.frozenDamage=3
  })
  if(s.frozenDamage)ui.number('Урон по замороженным',s.frozenDamage,n=>s.frozenDamage=n)
  ui.note('Состояние каждой цели проверяется до заморозки. Неуязвимые цели пропускаются.')
}

export function schoolPriceFields(ui:Controls,s:SchoolPrice){
  ui.pick('Школа заклинаний',schools,s.school,v=>s.school=v as SchoolPrice['school'])
  ui.number('Следующих заклинаний',s.count,n=>s.count=n)
  ui.pick('Стоимость',{less:'Удешевить',more:'Удорожить'},s.delta<0?'less':'more',v=>s.delta=(v==='less'?-1:1)*Math.abs(s.delta))
  ui.number('На сколько маны',Math.abs(s.delta),n=>s.delta=Math.sign(s.delta)*n)
  ui.note('Эффект сохраняется после гибели существа. Каждое разыгранное заклинание этой школы расходует одно применение.')
}
