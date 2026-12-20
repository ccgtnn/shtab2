import {markerCapacity as capacity,miniLimit} from '../domain/markerLimits.ts'
import type {Action,Style as ReactionStyle} from '../animation/reaction.ts'
import {particleLimit,type Kind} from '../animation/heroChange.ts'
import {stateNames,powerKey,type Style} from '../scene/states/model.ts'
import {colors} from '../workshop/render.ts'
export type Faction=keyof typeof colors

export const spheres={A:'A · Печать',B:'B · Стекло',C:'C · Чары'}
export const factions=['Разные',...Object.keys(colors)] as const
export const variants={A:'Арена',B:'Минимализм',C:'Фэнтези',D:'VoidBreakers'}
export const materials={C:'Классика',C1:'Магическое стекло',C2:'Энергия',C3:'Обсидиан',C4:'Небесный металл'}
export {capacity}
export function limits({secrets,mini,quest}:Pick<Settings,'secrets'|'mini'|'quest'>){
  const free=capacity-Number(quest)
  return {used:secrets+mini+Number(quest),secrets:free-mini,mini:Math.min(miniLimit,free-secrets),canQuest:secrets+mini<capacity}
}
export const faces={serafina:'Серафина',irga:'Ирга'}
export const dropFields=[
  ['dropX','Капля X',-110,110,1,'%'],
  ['dropY','Капля Y',-110,110,1,'%'],
  ['dropSize','Размер',40,200,1,'%'],
  ['dropGlow','Свечение',0,100,1,'%'],
] as const
export const changes={A:'Перерождение',B:'Разлом',C:'Вознесение',D:'Затмение'}
export const changeFields=[
  ['changeDuration','Длительность',600,3000,50,' мс'],
  ['changePower','Эффекты',0,100,1,'%'],
  ['particles','Частицы',0,particleLimit,1,''],
  ['changeSpeed','Просмотр',25,200,5,'%'],
  ['shake','Встряска',0,100,1,'%'],
  ['dimming','Затемнение',0,100,1,'%'],
] as const
export const fields=[
  ['intensity','Интенсивность',0,100,1,'%'],
  ['speed','Скорость',25,200,5,'%'],
  ['hp','Здоровье',1,100,1,''],
  ['baseHP','Базовые ОЗ',1,100,1,''],
  ['maxHP','Макс. ОЗ',1,100,1,''],
  ['attack','Атака',0,100,1,''],
  ['armor','Броня',0,100,1,''],
  ['secrets','Секреты',0,5,1,''],
  ['mini','Мини-квесты',0,miniLimit,1,''],
  ['secretSize','Размер сфер',60,150,1,'%'],
  ['questSize','Медальон',60,150,1,'%'],
  ['miniSize','Размер мини',60,150,1,'%'],
  ['angle','Шаг дуги',12,42,1,'°'],
  ['ring','Кольцо',2,10,1,''],
  ['required','Цель',1,30,1,''],
  ['progress','Прогресс',0,30,1,''],
  ['size','Размер героя',70,140,1,'%'],
  ['frame','Рамка',50,150,1,'%'],
  ['glow','Свечение',0,100,1,'%'],
  ['icons','Значки',80,120,1,'%'],
  ['digits','Цифры',75,125,1,'%'],
  ['x','Значки X',-14,14,1,''],
  ['y','Значки Y',-14,14,1,''],
  ['shield','Щит',80,120,1,'%'],
  ['ax','Щит X',-18,18,1,''],
  ['ay','Щит Y',-12,16,1,''],
] as const
export const reactions={
  damage:'Получить урон',absorb:'Поглощение',break:'Сломать броню',pierce:'Пробитие',
  heal:'Лечение',boost:'Усилить здоровье',guard:'Получить броню',buff:'Получить атаку',
} satisfies Record<Action,string>
export const matchAudioFields=[['matchVolume','Громкость',0,100,1,'%']] as const
export const matchFields=[
  ['entranceMs','Появление',500,3000,50,' мс'],
  ['deathMs','Гибель',600,3500,50,' мс'],
  ['victoryMs','Победа',600,3500,50,' мс'],
  ['matchPower','Эффекты',0,100,1,'%'],
  ['matchParticles','Частицы',0,particleLimit,1,''],
  ['matchShake','Встряска',0,100,1,'%'],
  ['matchDim','Затемнение',0,100,1,'%'],
  ['matchSpeed','Скорость',25,200,5,'%'],
] as const
export const armorFields=[['armorVolume','Громкость',0,100,1,'%']] as const
export const reactionFields=[
  ['amount','Величина',1,50,1,''],
  ['reactionPower','Сила',0,100,1,'%'],
  ['reactionSpeed','Скорость',25,200,5,'%'],
  ['reactionShake','Встряска',0,100,1,'%'],
] as const
export const cloakFields=[
  ['transparency','Прозрачность',0,100,1,'%'],
  ['cloakPower','Сила дымки',0,100,1,'%'],
  ['cloakSpeed','Скорость',25,200,5,'%'],
] as const
export const criticalFields=[
  ['criticalAt','Порог ОЗ',1,100,1,''],
  ['criticalPower','Свечение',0,100,1,'%'],
] as const
export const defaults={
  entrance:'A' as ReactionStyle,death:'A' as ReactionStyle,victory:'A' as ReactionStyle,
  entranceVoice:'A' as ReactionStyle,deathVoice:'A' as ReactionStyle,victoryVoice:'A' as ReactionStyle,matchVolume:85,
  entranceMs:1200,deathMs:1600,victoryMs:1800,matchPower:85,matchParticles:96,
  matchShake:35,matchDim:45,matchSpeed:100,matchLoop:false,
  guardVoice:'A' as ReactionStyle,breakVoice:'A' as ReactionStyle,armorVolume:100,
  reaction:'damage' as Action,amount:7,hitStyle:'A' as ReactionStyle,reactionPower:85,reactionSpeed:100,reactionShake:45,
  cloak:false,cloakStyle:'A' as ReactionStyle,transparency:58,cloakPower:75,cloakSpeed:100,
  critical:true,criticalAt:10,criticalPower:70,
  variant:'D' as keyof typeof variants,face:'serafina' as keyof typeof faces,ally:true,
  changeKind:'A' as Kind,changeDuration:1500,changePower:80,particles:96,changeSpeed:100,shake:30,dimming:55,
  bleed:false,freeze:false,divine:false,barrier:false,
  bleedPower:80,freezePower:100,divinePower:80,barrierPower:80,
  bleedStyle:'A' as Style,divineStyle:'B' as Style,
  dropX:-76,dropY:24,dropSize:100,dropGlow:55,dropPulse:true,
  material:'C' as keyof typeof materials,animate:true,intensity:75,speed:100,
  sphere:'C' as keyof typeof spheres,faction:'Разные' as Faction|'Разные',
  secretSize:100,miniSize:100,questSize:100,angle:24,ring:6,
  secrets:0,mini:0,quest:false,progress:3,required:5,
  hp:30,baseHP:30,maxHP:30,attack:0,armor:0,size:100,frame:100,glow:45,
  icons:100,digits:100,x:0,y:0,shield:100,ax:0,ay:0,
}
export const desktop:Settings={...defaults,
  deathVoice:'C',
  entrance:'A',death:'C',victory:'C',entranceMs:1200,deathMs:2250,victoryMs:2850,matchPower:64,
  reaction:'buff',cloak:false,cloakStyle:'C',variant:'C',sphere:'B',secretSize:113,questSize:102,angle:29,
  bleed:true,dropX:51,dropY:-42,dropSize:111,dropGlow:37,faction:'Бирюзовый',shield:95,
  material:'C3',secrets:5,quest:false,attack:26,armor:26,digits:88,x:-10,y:-4,ax:9,ay:14}
export type Settings=typeof defaults

export function restore(saved:Partial<Omit<Settings,'mini'> & {mini:boolean|number}>|null,preset=defaults,onOverflow?:()=>void){
  const result={...preset}
  if(!saved)return result
  // Profiles from before indicators existed had no active quests or secrets.
  if(Object.keys(saved).length)Object.assign(result,{quest:false,secrets:0,mini:0})
  for(const [name,,min,max] of [...fields,...dropFields,...changeFields,...reactionFields,...armorFields,...matchFields,...matchAudioFields,...cloakFields,...criticalFields]){
    const n=saved[name]
    if(typeof n==='number'&&Number.isInteger(n)&&n>=min&&n<=max)result[name]=n
  }
  // Older saves may have more health than the preset maximum.
  result.maxHP=Math.max(result.hp,result.maxHP)
  result.progress=Math.min(result.progress,result.required)
  if(typeof saved.mini==='boolean')result.mini=Number(saved.mini)
  if(typeof saved.sphere==='string'&&Object.hasOwn(spheres,saved.sphere))result.sphere=saved.sphere
  if(saved.faction&&factions.includes(saved.faction))result.faction=saved.faction
  if(typeof saved.quest==='boolean')result.quest=saved.quest
  if(limits(result).used>capacity){
    onOverflow?.()
    result.secrets=Math.min(result.secrets,capacity-Number(result.quest))
    result.mini=limits(result).mini
  }
  for(const name of stateNames){
    const enabled=saved[name]
    if(typeof enabled==='boolean')result[name]=enabled
    const key=powerKey(name)
    const value=saved[key]
    if(typeof value==='number'&&Number.isInteger(value)&&value>=0&&value<=100)result[key]=value
  }
  for(const name of ['bleedStyle','divineStyle'] as const){
    const style=saved[name]
    if(style==='A'||style==='B'||style==='C')result[name]=style
  }
  if(typeof saved.reaction==='string'&&Object.hasOwn(reactions,saved.reaction))result.reaction=saved.reaction
  for(const key of ['cloak','critical','matchLoop'] as const){
    const value=saved[key]
    if(typeof value==='boolean')result[key]=value
  }
  for(const key of ['hitStyle','cloakStyle','guardVoice','breakVoice','entrance','death','victory','entranceVoice','deathVoice','victoryVoice'] as const){
    const value=saved[key]
    if(value==='A'||value==='B'||value==='C')result[key]=value
  }
  if(typeof saved.dropPulse==='boolean')result.dropPulse=saved.dropPulse
  if(typeof saved.changeKind==='string'&&Object.hasOwn(changes,saved.changeKind))result.changeKind=saved.changeKind
  if(typeof saved.animate==='boolean')result.animate=saved.animate
  if(typeof saved.material==='string'&&Object.hasOwn(materials,saved.material))result.material=saved.material
  if(typeof saved.ally==='boolean')result.ally=saved.ally
  if(typeof saved.face==='string'&&Object.hasOwn(faces,saved.face))result.face=saved.face
  if(typeof saved.variant==='string'&&Object.hasOwn(variants,saved.variant))result.variant=saved.variant
  return result
}
