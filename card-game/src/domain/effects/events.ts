import {tribes} from '../abilityBuilder.ts'
import {playObject,validPlayFilter} from './playHistory.ts'
import {copyLabel} from './cardCopy.ts'
import {groupLabel} from './groupStats.ts'
import {schools} from '../factions.ts'
import type {Effect,Step,Trigger} from './model.ts'

export const events={
  killUnit:'Уничтожение существа в бою',shieldLost:'Потеря божественного щита',hitHero:'Урон вражескому герою',
  turnStart:'Начало вашего хода',turnEnd:'Конец вашего хода',freezeEnemy:'Заморозка противника',
  markedDeath:'Гибель отмеченного врага',heroDamaged:'Урон вашему герою в свой ход',summoned:'Призыв союзника',
  secretTriggered:'Срабатывание секрета',cardPlayed:'Розыгрыш карты',spellCast:'Розыгрыш заклинания',allyFull:'Полное исцеление союзника',
  allyHealed:'Исцеление союзника',allyDeath:'Гибель союзника',enemyDeath:'Гибель врага'
}
export type EventName=keyof typeof events
export const isEvent=(when:Trigger):when is EventName=>Object.hasOwn(events,when)
export const turnEvent=(when:Trigger)=>when==='turnStart'||when==='turnEnd'
export const reactionActions={draw:'Взять карты',copyCards:copyLabel,groupStats:groupLabel,armor:'Дать броню герою',heal:'Лечить своего героя',mend:'Лечить самого раненого союзника',
  attack:'Усилить атаку источника',growth:'Увеличить здоровье источника'}

export function reactionOptions(when:Trigger,persistent=false):Record<string,string>{
  const {armor,heal,attack,growth}=reactionActions
  if(when==='selfDamaged')return {armor}
  if(persistent)return {armor,heal}
  if(when==='secretTriggered')return {draw:reactionActions.draw,retaliate:'Урон случайному противнику',rearm:'Установить копию секрета'}
  if(when==='heroDamaged')return {...reactionActions,create:'Создать существо',reflect:'Повторить урон по герою противника'}
  if(when==='killUnit')return {...reactionActions,healSelf:'Исцелить источник'}
  if(when==='shieldLost')return {...reactionActions,retaliate:'Урон случайному противнику',restoreShield:'Вернуть потерянный щит'}
  if(when==='turnEnd')return {...reactionActions,enemyWave:'Урон всем противникам',create:'Создать существо'}
  if(when==='allyHealed')return {healGrowth:'Увеличить здоровье исцелённого существа',armor,heal,attack,growth}
  if(when==='allyFull')return {armor,heal,attack,growth,copyCards:copyLabel,groupStats:groupLabel}
  return reactionActions
}

export function reactionStep(s:Step,when:Trigger,persistent:boolean){
  if('action' in s&&s.action==='reinforce')return !persistent&&(when==='spellCast'&&s.mode==='ignite'||when==='turnEnd'&&s.mode==='trophy')
  if(!('action' in s)||!Object.hasOwn(reactionOptions(when,persistent),s.action))return false
  return s.action!=='heal'||s.target==='ownHero'&&typeof s.amount==='number'
}

export function validEvent(e:Record<string,unknown>,version:unknown){
  const when=e.when as Trigger
  if(!isEvent(when)&&when!=='selfDamaged'||version===2)return !isEvent(when)&&Object.keys(e).length===2
  const keys=['when','steps','limit','perTurn']
  const count=(n:unknown)=>typeof n==='number'&&Number.isInteger(n)&&n>=1&&n<=99
  if('limit' in e&&!count(e.limit)||'perTurn' in e&&!count(e.perTurn))return false
  if(turnEvent(when)&&e.duration==='match')keys.push('duration')
  if(when==='shieldLost'&&(e.shieldOwner==='self'||e.shieldOwner==='other'))keys.push('shieldOwner')
  if(when==='freezeEnemy'&&e.first===true&&!('perTurn' in e))keys.push('first')
  if(when==='allyDeath'&&typeof e.fallen==='string'&&Object.hasOwn(tribes,e.fallen))keys.push('fallen')
  if(when==='summoned'&&typeof e.summoned==='string'&&Object.hasOwn(tribes,e.summoned))keys.push('summoned')
  if(when==='cardPlayed'){if(!validPlayFilter(e.played))return false;keys.push('played')}
  if(when==='spellCast'&&typeof e.school==='string'&&Object.hasOwn(schools,e.school))keys.push('school')
  return Object.keys(e).every(k=>keys.includes(k))&&
    (e.steps as Step[]).every(s=>reactionStep(s,when,e.duration==='match'))
}

export function eventText(e:Effect){
  const school=e.school==='none'?'без школы':e.school?'школы «'+schools[e.school]+'»':'любой школы'
  const unit=e.shieldOwner==='self'?'это существо':e.shieldOwner==='other'?'другое союзное существо':'союзное существо'
  const prefix={
    killUnit:'Когда это существо уничтожает другое в бою',
    shieldLost:'Когда '+unit+' теряет божественный щит',hitHero:'Когда это существо наносит урон вражескому герою',
    turnStart:'В начале вашего хода',turnEnd:'В конце вашего хода',
    freezeEnemy:e.first?'При первой за ход заморозке противника':'Когда вы замораживаете противника',
    summoned:'Когда вы призываете '+(e.summoned?'существо типа «'+tribes[e.summoned]+'»':'существо'),
    markedDeath:'Когда погибает отмеченное вражеское существо',
    heroDamaged:'Когда ваш герой получает урон в ваш ход',
    secretTriggered:'После срабатывания вашего секрета',
    cardPlayed:'После розыгрыша вами '+playObject[e.played??'any'],
    spellCast:'При розыгрыше вами заклинания '+school,
    allyHealed:'После исцеления союзного существа',
    allyFull:'Когда другое союзное существо полностью исцелено',
    allyDeath:'После гибели другого союзного существа'+(e.fallen?' типа «'+tribes[e.fallen]+'»':''),enemyDeath:'После гибели вражеского существа',
    selfDamaged:'После получения урона этим существом'
  }
  const name=prefix[e.when as keyof typeof prefix]
  const duration=e.duration==='match'?'До конца партии · ':''
  const limits=[e.perTurn&&'за ход до '+e.perTurn,e.limit&&'всего до '+e.limit].filter(Boolean)
  return duration+name+(limits.length?' ('+limits.join(', ')+')':'')+' '
}
