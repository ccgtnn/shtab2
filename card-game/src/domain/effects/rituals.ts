import {templates} from './creation.ts'
import {tribes} from '../abilityBuilder.ts'
import type {Tribe} from '../cards.ts'

export const rituals={
  summonQuest:'Квест на призыв',skipDraw:'Пропуск атаки и добор',hurtSpawn:'Самоурон и призыв',
  destroyShuffle:'Уничтожение и замешивание',sacrificeDraw:'Жертва для добора',hurtBuff:'Самоурон и усиление',
  killHeal:'Лечение за убийство',pickTop:'Выбор из верхних карт',waveSelf:'Урон существам и своему герою',
  wipeSelf:'Уничтожение всех и самоурон',hurtHero:'Урон своему герою'
}
export type Ritual=
  | {action:'summonQuest',target:'free',amount:number,tribe:Tribe,reward:'sleeper'}
  | {action:'skipDraw'|'sacrificeDraw',target:'chosenUnit',amount:number}
  | {action:'hurtSpawn',target:'free',amount:number,count:number,template:string}
  | {action:'destroyShuffle',target:'chosenUnit',amount:number,insert:'nightmare'}
  | {action:'hurtBuff'|'killHeal',target:'chosenUnit',amount:number,value:number}
  | {action:'pickTop'|'waveSelf'|'wipeSelf'|'hurtHero',target:'free',amount:number}

export function isRitual(s:{action?:unknown}):s is Ritual{
  return typeof s.action==='string'&&Object.hasOwn(rituals,s.action)
}
export function validRitual(s:Record<string,unknown>){
  if(!isRitual(s)||!Number.isInteger(s.amount)||s.amount<1||s.amount>99)return false
  const n=Object.keys(s).length
  const unit=['skipDraw','sacrificeDraw','destroyShuffle','hurtBuff','killHeal'].includes(s.action)
  if(s.target!==(unit?'chosenUnit':'free'))return false
  switch(s.action){
    case 'summonQuest':return n===5&&s.reward==='sleeper'&&typeof s.tribe==='string'&&Object.hasOwn(tribes,s.tribe)
    case 'hurtSpawn':return n===5&&Number.isInteger(s.count)&&s.count>0&&s.count<=7&&typeof s.template==='string'&&Object.hasOwn(templates,s.template)
    case 'destroyShuffle':return n===4&&s.insert==='nightmare'&&s.amount<=10
    case 'hurtBuff':case 'killHeal':return n===4&&Number.isInteger(s.value)&&s.value>0&&s.value<=99
    case 'pickTop':case 'skipDraw':case 'sacrificeDraw':return n===3&&s.amount<=10
    default:return n===3
  }
}
export function ritualText(s:Ritual,bonus:number){
  const n=s.amount,loss='получите '+n+' урона'
  const draw=n===1?'возьмите карту':'возьмите '+n+' карт'+(n<5?'ы':'')
  switch(s.action){
    case 'summonQuest':return 'квест. Всегда в стартовой руке. Призовите '+n+' существ типа «'+tribes[s.tribe]+'». Получите в руку «Спящий, Пожиратель миров»'
    case 'skipDraw':return 'выбранное вражеское существо пропускает следующую атаку. '+draw
    case 'hurtSpawn':return loss+'. Призовите '+s.count+' × «'+templates[s.template].name+'»'
    case 'destroyShuffle':return 'уничтожьте существо. Замешайте в колоду противника '+n+' × «Кошмар»'
    case 'sacrificeDraw':return 'пожертвуйте союзным существом и '+draw
    case 'hurtBuff':return loss+'. Дайте выбранному существу +'+s.value+'/+'+s.value
    case 'killHeal':return 'нанесите существу '+(n+bonus)+' урона. Если оно погибнет, восстановите своему герою '+s.value+' здоровья'
    case 'pickTop':return 'посмотрите верхние карты колоды (до '+n+'). Возьмите одну, остальные положите вниз колоды'
    case 'waveSelf':return 'нанесите '+(n+bonus)+' урона всем существам и вашему герою'
    case 'wipeSelf':return 'уничтожьте всех существ. '+loss
    case 'hurtHero':return loss
  }
}
