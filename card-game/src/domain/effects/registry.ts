import {controlLabel} from './control.ts'
import {frostLabel} from './frostGroup.ts'
import {schoolPriceLabel} from './schoolPrice.ts'
import {choiceLabel} from './cardChoice.ts'
import {copyLabel} from './cardCopy.ts'
import {groupLabel} from './groupStats.ts'
import {changes} from './unitChanges.ts'
import {events,isEvent,reactionOptions} from './events.ts'
import type {Step,Trigger} from './model.ts'

export const limits={blocks:8,steps:8,auras:8}
export const triggers={enter:'Боевой клич',death:'Предсмертный хрип',selfDamaged:'При получении урона',...events}
export type EventKey=keyof typeof triggers
const actions={hunt:'Охота по Метке',buffUnit:'Усилить выбранное существо',freezeGroup:frostLabel,...changes,chooseCard:choiceLabel,destroy:'Уничтожить существо',
  armor:'Дать броню герою',heal:'Лечить своего героя',draw:'Взять карты',
  count:'Лечить за каждого врага',targetHeal:'Лечить персонажа',damage:'Нанести урон'
}
export function options(when:EventKey,last:boolean):Record<string,string>{
  const {armor,heal,draw,count}=actions
  if(when==='selfDamaged'||isEvent(when))return reactionOptions(when)
  const create='Создать существо'
  if(when==='death')return {mana:'Получить пустые кристаллы',grantShield:'Щит случайному союзному существу',control:controlLabel,copyCards:copyLabel,create,armor,heal,draw,returnSelf:'Вернуть это существо в руку',damage:'Урон случайному врагу'}
  return {chargeWith:'Рывок при наличии союзника',recruit:'Призыв из колоды',selfHit:'Урон своему герою',combo:'Серия приёмов',playSecret:'Разыграть секрет из колоды',schoolPrice:schoolPriceLabel,copyCards:copyLabel,create,groupStats:groupLabel,...(last?actions:{armor,heal,draw,count}),burn:'Наложить горение'}
}
export function actionKey(s:Step){
  if('if' in s||s.action==='freeze'||s.action==='sequence')return
  if(s.action==='hunt'||s.action==='chargeWith'||s.action==='reflect'||s.action==='playSecret'||s.action==='rearm'||s.action==='grantShield'||s.action==='restoreShield'||s.action==='control'||s.action==='freezeGroup'||s.action==='schoolPrice'||s.action==='chooseCard'||s.action==='groupStats'||s.action==='destroy'||s.action==='returnSelf'||'part' in s)return s.action
  return typeof s.amount!=='number'?'count':s.action==='heal'&&s.target==='chosenCharacter'?'targetHeal':s.action
}
export function validBranches(s:Extract<Step,{if:'matches'}>,spell:boolean){
  return [s.then,s.else].every(branch=>{
    const leaf=branch[0]
    return branch.length===1&&'action' in leaf&&leaf.target===s.target&&
      (leaf.action==='damage'||spell&&leaf.action==='freeze')
  })
}
export function acceptsStep(when:Trigger,s:Step,last:boolean){
  if('if' in s)return s.if==='matches'&&when==='enter'&&last&&validBranches(s,false)
  if(s.action==='reinforce')return when==='enter'||when==='spellCast'||when==='turnEnd'
  if(s.action==='freeze')return when==='enter'&&last&&s.filter?.side==='enemy'
  if(when==='play'||s.action==='sequence')return false
  if(s.action==='create'&&s.target==='chosenUnit')return when==='enter'&&last
  if(s.action==='damage'&&when==='death'&&(s.target!=='randomEnemy'||s.filter))return false
  if(s.action==='heal'&&s.target==='chosenCharacter'&&typeof s.amount!=='number')return false
  return Object.hasOwn(options(when,last),actionKey(s)!)
}
