import type {Card,CardSpell,Creature,AuraTarget,UnitAbilities,Battlecry,Aura} from './cards.ts'
import {validActionFx,type ActionFx} from './actionFx.ts'
import {samples,spellDamage,spellText} from './spellCards.ts'
import {createCard,definitions,type Builtin} from './catalog.ts'

export const keywords={
 taunt:'Провокация',ward:'Защита от выбора заклинанием',cloak:'Маскировка',charge:'Рывок',rush:'Натиск',windfury:'Неистовство ветра',
 divine:'Божественный щит',poison:'Яд',lifesteal:'Похищение жизни',rebirth:'Перерождение',barrier:'Неуязвимость до конца хода'
}
export const tribes={beast:'Зверь',spore:'Спора',void:'Порождение'}
export const cries={heal:'Лечение персонажа',boost:'Атака до конца хода',destroy:'Уничтожение по атаке',
 freeze:'Заморозка персонажа',freezeUnit:'Заморозка существа',frostWave:'Урон и заморозка вражеского ряда'}
export const rattles={hero:'Урон герою врага',random:'Урон случайному врагу',summon:'Призыв токена'}
export const auras={neighbors:'Атака соседей',otherBeasts:'Бонус атаки другим существам',beastCharge:'Рывок',
 void:'Усиление Порождений и защита героя',discount:'Скидка на заклинания',tax:'Удорожание заклинаний врага'}
export const auraTargets:Record<AuraTarget,string>={beast:'Звери',spore:'Споры',void:'Порождения',all:'Все ваши существа'}
export function hasAuraTarget(kind?:string){
 return kind==='beastCharge'||kind==='otherBeasts'
}
export const tokens=(Object.keys(definitions) as Builtin[]).filter(id=>definitions[id].token)
export function passiveKey(k:string){
 return ['tribe','armor','spellPower','aura','auraTarget','auraValue','auraHealth'].includes(k)
}
export type Rules=Partial<Record<keyof typeof keywords,boolean>>&{
 tribe?:keyof typeof tribes,armor?:number,spellPower?:number,cry?:keyof typeof cries,cryValue?:number,
 rattle?:keyof typeof rattles,rattleValue?:number,count?:number,token?:Builtin,
 aura?:keyof typeof auras,auraTarget?:AuraTarget,auraValue?:number,auraHealth?:number,spell?:CardSpell,damage?:number,fx?:ActionFx
}
const number=(v:unknown,max=99)=>typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=max
const member=(o:object,v:unknown)=>typeof v==='string'&&Object.hasOwn(o,v)
export function validRules(card:Pick<Card,'kind'|'token'>,value:unknown){
 if(!value||typeof value!=='object'||Array.isArray(value))return false
 const r=value as Rules
 if(card.kind==='weapon')return false
 if(card.kind==='spell'){
   if(!member(samples,r.spell)||!number(r.damage))return false
   return 'fx' in r?Object.keys(r).length===3&&r.spell==='silence'&&validActionFx(r.fx):Object.keys(r).length===2
 }
 if(r.charge&&r.rush)return false
 const allowed=new Set([...Object.keys(keywords),'tribe','armor','spellPower','cry','rattle','aura'])
 for(const [key,v] of Object.entries(r))if(Object.hasOwn(keywords,key)&&v!==true)return false
 if('tribe' in r&&!member(tribes,r.tribe))return false
 for(const key of ['armor','spellPower'] as const)if(key in r&&!number(r[key]))return false
 if('cry' in r){
   if(!member(cries,r.cry)||card.token)return false
   if(r.cry!=='freeze'&&r.cry!=='freezeUnit'){
     allowed.add('cryValue')
     if(!number(r.cryValue))return false
   }
 }
 if('rattle' in r){
   if(!member(rattles,r.rattle))return false
   if(r.rattle==='summon'){
     allowed.add('count');allowed.add('token')
     if(card.token||!number(r.count,7)||!r.token||!tokens.includes(r.token))return false
   }else{
     allowed.add('rattleValue')
     if(!number(r.rattleValue))return false
   }
 }
 if('aura' in r){
   if(!member(auras,r.aura))return false
   if(hasAuraTarget(r.aura)&&'auraTarget' in r){
     allowed.add('auraTarget')
     if(!member(auraTargets,r.auraTarget))return false
   }
   if(r.aura!=='beastCharge'){
     allowed.add('auraValue')
     if(!number(r.auraValue))return false
   }
   if(r.aura==='void'){
     allowed.add('auraHealth')
     if(!number(r.auraHealth))return false
   }
 }
 return Object.keys(r).every(k=>allowed.has(k))
}

export function toRules(card:Card):Rules{
 if(card.kind==='weapon')return {}
 if(card.kind==='spell')return {spell:card.spell,damage:spellDamage(card.spell,0,card.damage),...(card.fx?{fx:card.fx}:{})}
 const {rattle,aura,auras:_list,...passives}=card.abilities??{}
 const r:Rules={...passives}
 if(card.tribe)r.tribe=card.tribe
 const c=card.battlecry
 if(c){
   r.cry=c.kind==='freeze'&&c.target==='creature'?'freezeUnit':c.kind
   if(c.kind!=='freeze')r.cryValue='amount' in c?c.amount:'minimum' in c?c.minimum:c.damage
 }
 if(typeof rattle==='number'){r.rattle='hero';r.rattleValue=rattle}
 else if(rattle?.kind==='random'){r.rattle='random';r.rattleValue=rattle.damage}
 else if(rattle?.kind==='summon'){r.rattle='summon';r.token=rattle.card.cardId as Builtin;r.count=rattle.count}
 if(aura&&aura.kind!=='multiply'){
   r.aura=aura.kind
   if('target' in aura&&aura.target)r.auraTarget=aura.target
   if(aura.kind!=='beastCharge')r.auraValue='amount' in aura?aura.amount:aura.attack
   if(aura.kind==='void')r.auraHealth=aura.health
 }
 return r
}
function cry(r:Rules):Battlecry|undefined{
 const n=r.cryValue!
 switch(r.cry){
   case 'freeze':case 'freezeUnit':return {kind:'freeze',target:r.cry==='freeze'?'character':'creature'}
   case 'heal':return {kind:'heal',target:'character',amount:n}
   case 'boost':return {kind:'boost',target:'creature',amount:n}
   case 'destroy':return {kind:'destroy',target:'creature',minimum:n}
   case 'frostWave':return {kind:'frostWave',damage:n}
 }
}
export function aura(r:Rules):Aura|undefined{
 const kind=r.aura
 if(!kind)return
 if(kind==='discount'||kind==='tax')return {kind,amount:r.auraValue!}
 const filter=r.auraTarget?{target:r.auraTarget}:{}
 if(kind==='beastCharge')return {kind,...filter}
 if(kind==='otherBeasts')return {kind,attack:r.auraValue!,...filter}
 if(kind==='void')return {kind,attack:r.auraValue!,health:r.auraHealth!}
 return {kind,attack:r.auraValue!}
}
function description(r:Rules){
 const n=r.cryValue
 switch(r.cry){
   case 'freeze':return 'Боевой клич: заморозьте персонажа.'
   case 'freezeUnit':return 'Боевой клич: заморозьте существо.'
   case 'heal':return 'Боевой клич: восстановите '+n+' здоровья персонажу.'
   case 'boost':return 'Боевой клич: дайте существу +'+n+' к атаке до конца хода.'
   case 'destroy':return 'Боевой клич: уничтожьте существо с атакой '+n+' или выше.'
   case 'frostWave':return 'Боевой клич: нанесите '+n+' урона всем вражеским существам и заморозьте их.'
   default:return ''
 }
}
export function applyRules(card:Card,r:Rules){
 if(card.kind==='weapon')return
 if(card.kind==='spell'){
   card.spell=r.spell!
   card.damage=r.damage
   if(r.fx)card.fx=r.fx
   else delete card.fx
   card.description=spellText(card.spell,0,r.damage)
   return
 }
 card.tribe=r.tribe
 card.battlecry=cry(r)
 card.description=description(r)
 const effects:UnitAbilities={}
 for(const k of [...Object.keys(keywords),'armor','spellPower'] as (keyof Rules)[])
   if(r[k])Object.assign(effects,{[k]:r[k]})
 if(r.aura)effects.aura=aura(r)
 if(r.rattle==='hero')effects.rattle=r.rattleValue
 if(r.rattle==='random')effects.rattle={kind:'random',damage:r.rattleValue!}
 if(r.rattle==='summon')effects.rattle={kind:'summon',card:createCard(r.token!) as Creature,count:r.count!}
 card.abilities=Object.keys(effects).length?effects:undefined
}
