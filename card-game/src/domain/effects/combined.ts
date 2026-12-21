import {rituals,validRitual,ritualText,isRitual,type Ritual} from './rituals.ts'
import {templates} from './creation.ts'
import {drawText} from './drawText.ts'

export const combined={...rituals,
  armorShot:'Урон по броне',ashDraw:'Добор за горение',soldierDraw:'Добор за солдат',
  prey:'Метка и добор',markVolley:'Метка и урон по ряду',weaponBuff:'Усилить оружие',drawByAttack:'Добор по атаке союзников',heroBoost:'Атака и броня героя',
  damageChoice:'Урон или урон с добором',damageSpawn:'Массовый урон и призыв за гибель',
  destroySpawn:'Уничтожение и призыв на стороне цели'
}
export type Combined=Ritual
  | {action:'armorShot',target:'chosenUnit',amount:number}
  | {action:'ashDraw'|'soldierDraw',target:'free',amount:number}
  | {action:'prey',target:'chosenUnit',amount:number}
  | {action:'markVolley',target:'free',amount:number}
  | {action:'weaponBuff',target:'free',amount:number}
  | {action:'drawByAttack',target:'free',amount:number,attack:number}
  | {action:'heroBoost',target:'free',amount:number,armor:number}
  | {action:'damageChoice',target:'chosenUnit',amount:number,alternate:number,draw:number}
  | {action:'damageSpawn',target:'free',amount:number,template:string}
  | {action:'destroySpawn',target:'chosenUnit',amount:number,template:string}

export function isCombined(s:{action:unknown}):s is Combined{
  return typeof s.action==='string'&&Object.hasOwn(combined,s.action)
}
export function validCombined(s:Record<string,unknown>){
  if(typeof s.action==='string'&&Object.hasOwn(rituals,s.action))return validRitual(s)
  const int=(v:unknown,min=1,max=99)=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max
  if(!int(s.amount))return false
  const size=Object.keys(s).length
  if(s.action==='armorShot')return size===3&&s.target==='chosenUnit'&&s.amount===1
  if(s.action==='ashDraw'||s.action==='soldierDraw')return size===3&&s.target==='free'&&int(s.amount,1,10)
  if(s.action==='damageChoice')return s.target==='chosenUnit'&&size===5&&int(s.alternate)&&int(s.draw,1,10)
  if(s.action==='prey')return size===3&&s.target==='chosenUnit'&&int(s.amount,1,10)
  if(s.action==='markVolley')return size===3&&s.target==='free'
  if(s.action==='weaponBuff')return size===3&&s.target==='free'
  if(size!==4)return false
  if(s.action==='drawByAttack')return s.target==='free'&&int(s.attack,0)&&int(s.amount,1,10)
  if(s.action==='heroBoost')return s.target==='free'&&int(s.armor)
  return typeof s.template==='string'&&Object.hasOwn(templates,s.template)&&
    (s.action==='damageSpawn'?s.target==='free':s.action==='destroySpawn'&&s.target==='chosenUnit'&&int(s.amount,1,7))
}
export function combinedText(s:Combined,bonus=0){
  if(isRitual(s))return ritualText(s,bonus)
  switch(s.action){
    case 'armorShot':return 'нанесите существу урон, равный вашей броне. Броня не расходуется'
    case 'ashDraw':return drawText({action:'draw',target:'deck',amount:s.amount})+'. Если есть горящий противник, возьмите ещё одну карту'
    case 'soldierDraw':return 'возьмите по карте за каждого вашего солдата (максимум '+s.amount+')'
    case 'drawByAttack':return 'возьмите по карте за каждое союзное существо с атакой '+s.attack+' (максимум '+s.amount+')'
    case 'prey':return 'отметьте вражеское существо. Оно получает на 1 больше урона. '+drawText({action:'draw',target:'deck',amount:s.amount})
    case 'markVolley':return 'отметьте всех вражеских существ и нанесите каждому '+(s.amount+bonus)+' урона ('+(s.amount+bonus+1)+' с Меткой)'
    case 'weaponBuff':return 'дайте вашему оружию +'+s.amount+' к атаке'
    case 'heroBoost':return 'ваш герой получает +'+s.amount+' к атаке до конца хода и '+s.armor+' ед. брони'
    case 'damageChoice':return 'выберите одно — нанесите существу '+(s.amount+bonus)+' урона или нанесите '+
      (s.alternate+bonus)+' урона и '+drawText({action:'draw',target:'deck',amount:s.draw})
    case 'damageSpawn':case 'destroySpawn':{
      const t=templates[s.template],name='«'+t.name+'» '+t.attack+'/'+t.health
      return s.action==='destroySpawn'?'уничтожьте существо и призовите на его стороне '+s.amount+' × '+name:
        'нанесите всем вражеским существам '+(s.amount+bonus)+' урона. Призовите '+name+' за каждое погибшее от этого существо'
    }
  }
}
