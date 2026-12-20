import {cloakStyles} from '../domain/actionFx.ts'
import {chains} from '../domain/combatFx.ts'
import {placementSizes} from '../animation/abilityCue.ts'
import {motifs,hues} from '../scene/creature/markArt.ts'
import {stateNames} from '../scene/states/model.ts'
import {marks} from '../scene/creature/marks.ts'
export const flags=[...stateNames,...marks,'aura','windfury','dropPulse','cloak'] as const
export const faces={'01':'Отряд 01','02':'Отряд 02','06':'Отряд 06','08':'Отряд 08',
  '12':'Отряд 12','13':'Отряд 13','17':'Отряд 17'}
export const frames={A:'Арена',B:'Классическая',C:'Фэнтезийная',D:'VoidBreakers'}
export const styles={A:'Круглые',B:'Объёмные',C:'Символы'}
export const shapes={circle:'Круг',oval:'Овал',card:'Карта'}
export const states={normal:'Обычное',ready:'Готово к атаке',chosen:'Выбрано для атаки',target:'Цель атаки',harmful:'Вредное заклинание',beneficial:'Полезное заклинание',tired:'Только призван',spent:'Уже атаковал'}
export const legends={L1:'L1 · Классическое золото',L2:'L2 · Драгоценная оправа',L3:'L3 · Энергия Разлома'}
export const knights={A:'Арка',B:'Шеврон',C:'Турнирный',D:'Лилия',E:'Капля',F:'Орден'}
export const classic={T1:'Рыцарский',T2:'Бастион',T3:'Крылатый'}
export const shields={...classic,...knights}
const taunts={none:'Нет',active:'Есть',suppressed:'Снята'}
export {chains}
export const finishes={plain:'Гладкий',facet:'Грани',satin:'Шлифовка',hammer:'Чеканка',scale:'Чешуя',damask:'Дамаск'}
const mount={A:'Медальон',B:'Герб',C:'Кристалл'}
export const workshopCloak=[['transparency','Прозрачность',0,100],['cloakPower','Сила дымки',0,100],['cloakSpeed','Скорость',0,200]] as const
export const choices={
  placementStyle:{A:'Вспышка',B:'Печать',C:'Крылья',D:'Гроза',E:'Кометы',F:'Кристаллы'},placementColor:hues,
  reaction:{lethal:'Смертельный удар',damage:'Получить урон',absorb:'Поглощение',break:'Сломать броню',pierce:'Пробитие',heal:'Лечение',boost:'Усилить здоровье',guard:'Получить броню',buff:'Усилить атаку'},
  deathStyle:{A:'Раскол',B:'Воронка',C:'Пепел'},
  hitStyle:{A:'A · Арена',B:'B · Импульс',C:'C · Тяжёлый'},
  guardVoice:{A:'A · Сталь',B:'B · Чары',C:'C · Энергия'},
  breakVoice:{A:'A · Разрыв металла',B:'B · Раскол щита',C:'C · Тяжёлый слом'},
  sleepPath:{A:'Качание',B:'Разлёт',C:'Спираль'},
  windStyle:{A:'Орбита',B:'Переплетение',C:'Вихрь'},windColor:hues,
  windLeft:{'2':'Две','1':'Одна','0':'Исчерпаны'},windDirection:{cw:'По часовой',ccw:'Против часовой'},
  auraStyle:{A:'Волна',B:'Руны',C:'Искры'},auraColor:hues,
  poisonEffect:{A:'Пузырьки',B:'Клыки',C:'Вихрь'},
  lifestealIcon:motifs.lifesteal,lifestealColor:hues,lifestealStyle:mount,
  poisonIcon:motifs.poison,rattleIcon:motifs.rattle,rebirthIcon:motifs.rebirth,
  poisonColor:hues,rattleColor:hues,rebirthColor:hues,
  poisonStyle:mount,rattleStyle:mount,rebirthStyle:mount,cloakStyle:cloakStyles, legendStyle:legends,frame:frames,shape:shapes,style:styles,state:states,face:faces,side:{ally:'Союзник',enemy:'Противник'},taunt:taunts,tauntStyle:shields,finish:finishes,silence:{off:'Нет',...chains},
  divineMotion:{classic:'Перелив',pulse:'Дыхание',orbit:'Световые дуги'},
  dropMotion:{flow:'Стекание',beat:'Сердцебиение',drip:'Капель'},
  divineStyle:{A:'Классика',B:'Стекло',C:'Магия'},bleedStyle:{A:'Алая',B:'Рубин',C:'Багровая'}}
function markFields<K extends typeof marks[number]>(key:K){
  return [[`${key}Size`,'Размер знака',70,140],[`${key}Y`,'Сдвиг по Y',-15,25],[`${key}Glow`,'Свечение',0,100]] as const
}
export const groups={
  'При размещении':[['placementSize','Размер эффекта',placementSizes.min,placementSizes.max],['placementPower','Яркость',10,100],['placementSpeed','Скорость',25,200]],
  'Реакции':[['amount','Величина',1,50],['reactionPower','Сила эффекта',0,100],['reactionShake','Встряска',0,100],['reactionSpeed','Скорость',25,200],['armorVolume','Звук брони',0,100]],
  'Ход и атака':[['readyY','Стрелка по Y',-60,60],['sleepShade','Затемнение',0,85],['sleepSize','Размер Z',65,140],['sleepSwing','Размах Z',0,150],['sleepY','Сдвиг Z по Y',-25,50],['turnLight','Яркость',30,100],['turnWidth','Толщина контура',60,150],['turnSpeed','Темп анимации',0,200]],
  'Неистовство ветра':[
    ['windSpeed','Скорость полёта',0,220],['windRadius','Радиус',92,114],['windLength','Длина следа',40,140],
    ['windWidth','Толщина',40,180],['windWave','Размах волны',0,150],['windPower','Яркость',10,100],
    ['windGlow','Свечение',0,100],['windBurst','Импульс',0,150],['windTempo','Темп демо',40,200]],
  'Аура':[['auraPower','Яркость',10,100],['auraSpeed','Скорость',0,200],['auraEdge','Выступ ауры',0,25],['auraSpread','Дальность волны',0,100]],
  'Похищение жизни':[...markFields('lifesteal'),['lifeSpeed','Скорость потока',50,180],['lifePower','Яркость потока',15,100]],
  'Яд':[...markFields('poison'),['poisonScale','Размер эффекта',60,140],['poisonSpeed','Скорость',25,200]],'Предсмертный хрип':markFields('rattle'),'Перерождение':markFields('rebirth'),
  'Маскировка':workshopCloak,
  'Божественный щит':[['divinePower','Яркость щита',0,100],['divineSize','Размер сферы',105,135],
    ['divineSpeed','Темп щита',0,200],['divineDepth','Размах',0,100],['divineGlow','Ореол',0,100]],
  'Неуязвимость':[['barrierPower','Яркость рун',0,100],['barrierSpeed','Темп рун',0,200]],
  'Заморозка':[['freezePower','Плотность льда',0,100],['freezeSpeed','Темп мерцания',0,200]],
  'Капля крови':[['dropX','Капля X',-100,100],['bleedRounds','Раундов',1,99],['bleedPower','Яркость капли',0,100],['flowSpeed','Темп капли',0,200],['dropTravel','Ход капли',0,150],['countSize','Размер цифр',65,110],['dropY','Капля Y',-100,100],['dropSize','Размер капли',40,180],['dropGlow','Сияние',0,100]],
  'Безмолвие':[['chainSize','Размер звеньев',65,140],['chainY','Сдвиг по Y',-45,45],['chainLight','Свечение',0,100],['chainSpeed','Скорость',0,200]],
  'Щит провокации':[['relief','Глубина рельефа',0,100],['guardWidth','Ширина',90,115],['guardHeight','Высота',90,115],['ghost','Видимость при безмолвии',0,60]],
  'Легендарное оформление':[
    ['goldWidth','Толщина золота',60,140],
    ['goldGlow','Свечение',0,150],['glint','Внутренний блик',0,100],['orbitPower','Потоки',0,100],['goldSpeed','Скорость',0,200]],
  'Геометрия и портрет':[
    ['size','Размер',55,145],['ratio','Ширина / высота',62,99],['thickness','Толщина',50,175],
    ['zoom','Масштаб',100,220],['panX','Сдвиг X',-100,100],['panY','Сдвиг Y',-100,100]],
  'Свет и движение':[['glow','Свечение',0,150],['motion','Интенсивность',0,100],['speed','Скорость',0,200]],
  'Характеристики':[['attack','Атака',0,999],['hp','Здоровье',0,999],['baseHP','Базовое ОЗ',1,999],
    ['maxHP','Максимум ОЗ',1,999],['armor','Броня',0,999]],
  'Медальоны и цифры':[['icons','Медальоны',55,140],['digits','Цифры',60,125],['shield','Размер брони',55,140],
    ['x','Все X',-45,45],['y','Все Y',-45,45],['tx','Атака X',-45,45],['ty','Атака Y',-45,45],
    ['hx','Здоровье X',-45,45],['hy','Здоровье Y',-45,45],['ax','Броня X',-45,45],['ay','Броня Y',-45,45]],
} as const
type SettingsChoices={[K in keyof typeof choices]:keyof typeof choices[K]}
export type Settings=SettingsChoices & Record<typeof flags[number],boolean> & {legend:boolean,legendAnimate:boolean,orbit:boolean} & Record<typeof groups[keyof typeof groups][number][0],number>
type Device='desktop'|'phone'
export function defaults(device:Device='desktop'):Settings{
  const phone:Settings={
    placementStyle:'A',placementColor:'gold',placementSize:100,placementPower:85,placementSpeed:100,
    deathStyle:'A',reaction:'damage',amount:7,hitStyle:'A',reactionPower:85,reactionShake:45,reactionSpeed:100,
    guardVoice:'A',breakVoice:'A',armorVolume:100,frame:'B',shape:'circle',style:'B',state:'normal',sleepPath:'B',sleepSwing:100,readyY:0,sleepShade:40,sleepSize:125,sleepY:0,turnLight:95,turnWidth:100,turnSpeed:100,face:'02',side:'ally',
    windfury:false,windStyle:'A',windColor:'ice',windDirection:'cw',windLeft:'2',
    windSpeed:100,windRadius:100,windLength:100,windWidth:100,windWave:80,windPower:95,windGlow:70,windBurst:100,windTempo:100,
    aura:false,auraStyle:'A',auraColor:'jade',auraPower:90,auraSpeed:100,auraEdge:12,auraSpread:48,
    poisonEffect:'A',poisonScale:100,poisonSpeed:100,poison:false,poisonIcon:'A',poisonColor:'acid',poisonStyle:'A',poisonSize:100,poisonY:0,poisonGlow:50,
    lifesteal:false,lifestealIcon:'A',lifestealColor:'rose',lifestealStyle:'A',lifestealSize:100,lifestealY:0,lifestealGlow:60,lifeSpeed:100,lifePower:95,
    rattle:false,rattleIcon:'A',rattleColor:'ivory',rattleStyle:'A',rattleSize:100,rattleY:0,rattleGlow:50,
    rebirth:false,rebirthIcon:'A',rebirthColor:'ice',rebirthStyle:'A',rebirthSize:100,rebirthY:0,rebirthGlow:50,
    cloak:false,cloakStyle:'C',transparency:58,cloakPower:75,cloakSpeed:100,
    freeze:false,bleed:false,barrier:false,divine:false,freezePower:100,bleedPower:80,barrierPower:80,divinePower:80,
    dropMotion:'flow',divineMotion:'classic',divineSpeed:100,divineDepth:65,divineGlow:30,
    dropTravel:100,countSize:100,freezeSpeed:100,barrierSpeed:100,
    bleedStyle:'A',divineStyle:'B',dropX:51,dropY:-42,dropGlow:37,divineSize:119,bleedRounds:3,flowSpeed:100,dropSize:152,dropPulse:true,
    silence:'off',chainSize:100,chainY:0,chainLight:75,chainSpeed:100,
    taunt:'none',tauntStyle:'B',guardWidth:90,guardHeight:90,finish:'plain',relief:75,ghost:25,
    legend:false,legendStyle:'L1',legendAnimate:true,orbit:false,orbitPower:69,goldWidth:100,
    goldGlow:54,glint:65,goldSpeed:75,
    size:100,ratio:80,thickness:100,zoom:100,panX:0,panY:0,glow:55,motion:60,speed:100,
    attack:3,hp:12,baseHP:12,maxHP:12,armor:4,icons:100,digits:100,shield:100,
    x:0,y:0,tx:0,ty:0,hx:0,hy:0,ax:0,ay:0}
  if(device==='phone')return phone
  return {...phone,reaction:'absorb',state:'ready',readyY:42,rebirthStyle:'B',sleepShade:0,turnSpeed:49,divinePower:67,divineDepth:68,divineGlow:0,aura:false,auraColor:'gold',auraPower:75,auraSpeed:75,auraEdge:2,auraSpread:32,cloak:false,cloakStyle:'D',transparency:23,cloakPower:47,poison:true,poisonSpeed:154,poisonIcon:'B',rebirthIcon:'C',poisonY:4,lifestealY:4,rattleY:4,rebirthY:4,chainSize:88,chainLight:31,legend:true,legendStyle:'L2',goldWidth:121,goldGlow:50,glint:69,goldSpeed:106,
    face:'06',size:97,thickness:101,panX:2,panY:4,glow:58,motion:41,
    speed:63,icons:93,digits:97,shield:108,ax:5,ay:2}
}
export function restore(saved:Partial<Settings>|null,device:Device='desktop'){
  const s=defaults(device)
  if(!saved)return s
  if(saved.cloak===undefined)s.cloak=false
  if(saved.aura===undefined)s.aura=false
  if(saved.poison===undefined)s.poison=false
  if(saved.taunt===undefined)s.taunt='none'
  if(saved.silence===undefined)s.silence=saved.taunt==='suppressed'?'A':'off'
  if(saved.legend===undefined){s.legend=false;s.legendStyle='L1'}
  for(const k of ['legend','legendAnimate','orbit',...flags] as const){
    if(typeof saved[k]==='boolean')s[k]=saved[k]
  }
  for(const k of Object.keys(choices) as (keyof SettingsChoices)[]){
    const v=saved[k]
    if(typeof v==='string'&&Object.hasOwn(choices[k],v))Object.assign(s,{[k]:v})
  }
  for(const [k,,min,max] of Object.values(groups).flat()){
    const n=saved[k]
    if(typeof n==='number'&&Number.isFinite(n))s[k]=Math.min(max,Math.max(min,Math.round(n)))
  }
  return s
}
export const profile=(w:number,h:number):'phone'|'desktop'=>w<=640&&h>=w?'phone':'desktop'
export const storageKey=(device:string)=>'voidbreakers.sandbox.creatures.'+device

export function parseProfile(raw:string|null){
  try{return JSON.parse(raw??'null')}catch{return null}
}
export function loadProfile(raw:string|null,device:Device='desktop'){
  return restoreProfile(parseProfile(raw),device)
}
export function restoreProfile(saved:ReturnType<typeof parseProfile>,device:Device){
  const settings=restore(saved?.settings,device)
  const count:number=Number.isInteger(saved?.count)&&saved.count>=1&&saved.count<=7?saved.count:device==='phone'?7:3
  const edits:Record<number,Partial<Settings>>={}
  if(!saved&&device==='desktop')mixRarities(edits)
  for(let i=0;i<14;i++){
    const entry=saved?.edits?.[i]
    if(!entry||typeof entry!=='object')continue
    const clean=restore(entry,device)
    edits[i]=Object.fromEntries(Object.entries(clean).filter(([k])=>Object.hasOwn(entry,k)||(k==='silence'&&entry.taunt==='suppressed')))
  }
  return {settings,count,edits}
}

// Explicit demo edits. Portrait changes never affect rarity.
export function mixRarities(edits:Record<number,Partial<Settings>>){
  const styles=['L1','L2','L3'] as const
  for(let i=0;i<14;i++){
    const legend=i%2===0
    const edit=edits[i]??={}
    edit.legend=legend
    if(legend)edit.legendStyle=styles[(i/2)%3]
  }
}
