export const placementSizes={min:80,max:140}
export const placementStyles={A:'Вспышка',B:'Печать',C:'Крылья',D:'Гроза',E:'Кометы',F:'Кристаллы'}
export const placementFields=[['placementSize','Размер эффекта',placementSizes.min,placementSizes.max],
  ['placementPower','Яркость',10,100],['placementSpeed','Скорость',25,200]] as const
export const chainFields=[['chainSize','Размер звеньев',65,140],['chainY','Сдвиг по Y',-45,45],['chainLight','Свечение',0,100],['chainSpeed','Скорость',0,200]] as const
export const iceFields=[['freezePower','Плотность льда',0,100],['freezeSpeed','Темп мерцания',0,200]] as const
export const runeFields=[['barrierPower','Яркость рун',0,100],['barrierSpeed','Темп рун',0,200]] as const
export const sphereFields=[['divinePower','Яркость щита',0,100],['divineSize','Размер сферы',105,135],
    ['divineSpeed','Темп щита',0,200],['divineDepth','Размах',0,100],['divineGlow','Ореол',0,100]] as const
export const sphereStyles={A:'Классика',B:'Стекло',C:'Магия'}
export const sphereMotions={classic:'Перелив',pulse:'Дыхание',orbit:'Световые дуги'}
export const knights={A:'Арка',B:'Шеврон',C:'Турнирный',D:'Лилия',E:'Капля',F:'Орден'}
export const classic={T1:'Рыцарский',T2:'Бастион',T3:'Крылатый'}
export const shields={...classic,...knights}
export const finishes={plain:'Гладкий',facet:'Грани',satin:'Шлифовка',hammer:'Чеканка',scale:'Чешуя',damask:'Дамаск'}
export const hues={white:'Белый',acid:'Лайм',ivory:'Кость',ice:'Лёд',ruby:'Рубин',orchid:'Аметист',gold:'Золото',jade:'Нефрит',rose:'Роза'}
export const windStyles={A:'Орбита',B:'Переплетение',C:'Вихрь'}
export const directions={cw:'По часовой',ccw:'Против часовой'}
export const windFields=[
    ['windSpeed','Скорость полёта',0,220],['windRadius','Радиус',92,114],['windLength','Длина следа',40,140],
    ['windWidth','Толщина',40,180],['windWave','Размах волны',0,150],['windPower','Яркость',10,100],
    ['windGlow','Свечение',0,100],['windBurst','Импульс',0,150],['windTempo','Темп импульса',40,200]] as const
export const guardFields=[['relief','Глубина рельефа',0,100],['guardWidth','Ширина',90,115],['guardHeight','Высота',90,115]] as const

export const auraStyles={A:'Волна',B:'Руны',C:'Искры'}
export const poisonEffects={A:'Пузырьки',B:'Клыки',C:'Вихрь'}
export const bleedStyles={A:'Алая',B:'Рубин',C:'Багровая'}
export const dropMotions={flow:'Стекание',beat:'Сердцебиение',drip:'Капель'}
export const rattleIcons={A:'Череп',B:'Надгробие',C:'Песочные часы'}
export const bleedFields=[['dropX','Капля X',-100,100],['bleedRounds','Раундов',1,99],['bleedPower','Яркость капли',0,100],
  ['flowSpeed','Темп капли',0,200],['dropTravel','Ход капли',0,150],['countSize','Размер цифр',65,110],
  ['dropY','Капля Y',-100,100],['dropSize','Размер капли',40,180],['dropGlow','Сияние',0,100]] as const
export const lifeIcons={A:'Сердце',B:'Капля',C:'Крылья'}
export const rebirthIcons={A:'Феникс',B:'Пламя',C:'Вечный круг'}
export const lifeFields=[['lifeSpeed','Скорость потока',50,180],['lifePower','Яркость потока',15,100]] as const
export const poisonIcons={A:'Клыки',B:'Флакон',C:'Змея'}
export const mounts={A:'Медальон',B:'Герб',C:'Кристалл'}
export const auraFields=[['auraPower','Яркость',10,100],['auraSpeed','Скорость',0,200],['auraEdge','Выступ ауры',0,25],['auraSpread','Дальность волны',0,100]] as const
export const poisonFields=[['poisonScale','Размер эффекта',60,140],['poisonSpeed','Скорость',25,200]] as const
export const workshopCloak=[['transparency','Прозрачность',0,100],['cloakPower','Сила дымки',0,100],['cloakSpeed','Скорость',0,200]] as const
export function markFields<K extends string>(key:K){
  return [[`${key}Size`,'Размер знака',70,140],[`${key}Y`,'Сдвиг по Y',-15,25],[`${key}Glow`,'Свечение',0,100]] as const
}

// Form controls and import validation share the same field ownership and limits.
const [rattleSize,rattleY]=markFields('rattle')
export const traitControls={
  placement:{name:'размещения',fields:placementFields,options:['placementColor']},
  silence:{name:'цепей',fields:chainFields,options:[]},
  freeze:{name:'ледяной корки',fields:iceFields,options:[]},
  shield:{name:'сферы',fields:sphereFields,options:['divineMotion']},
  bleed:{name:'капли крови',fields:bleedFields,options:['dropMotion']},
  rattleMark:{name:'знака хрипа',fields:markFields('rattle'),options:['rattleColor','rattleStyle']},
  rattle:{name:'импульса хрипа',fields:[rattleSize,rattleY],options:['rattleColor']},
  taunt:{name:'провокации',fields:guardFields,options:['finish']},
  windfury:{name:'ветра',fields:windFields,options:['windColor','windDirection']},
  aura:{name:'ауры',fields:auraFields,options:['auraColor']},
  poison:{name:'яда',fields:poisonFields,options:['poisonColor']},
  lifesteal:{name:'потока жизни',fields:lifeFields,options:['lifestealColor']},
  lifestealMark:{name:'знака похищения жизни',fields:markFields('lifesteal'),options:['lifestealColor','lifestealStyle']},
  rebirthMark:{name:'знака перерождения',fields:markFields('rebirth'),options:['rebirthColor','rebirthStyle']},
  poisonMark:{name:'знака яда',fields:markFields('poison'),options:['poisonColor','poisonStyle']},
  cloak:{name:'маскировки',fields:workshopCloak,options:[]},
  barrier:{name:'рун',fields:runeFields,options:[]}
} as const
const choices={placementColor:hues,divineMotion:sphereMotions,dropMotion:dropMotions,rattleColor:hues,rattleStyle:mounts,
  lifestealColor:hues,lifestealStyle:mounts,rebirthColor:hues,rebirthStyle:mounts,
  finish:finishes,windColor:hues,windDirection:directions,auraColor:hues,poisonColor:hues,poisonStyle:mounts}
type Control=typeof traitControls[keyof typeof traitControls]
type NumericKey=Control['fields'][number][0]
export type TraitOptions={shatter?:boolean,dropPulse?:boolean}&Partial<Record<NumericKey,number>>&{
  [K in keyof typeof choices]?:keyof typeof choices[K]
}

export function controlsFor(visual:string,variant?:string){
  if(visual==='freeze'&&variant&&variant!=='shell')return
  if(Object.hasOwn(traitControls,visual))return traitControls[visual as keyof typeof traitControls]
}
export function validTraitOption(visual:string,key:string,value:unknown,variant?:string){
  const controls=controlsFor(visual,variant)
  if(!controls)return false
  if(key==='shatter')return visual==='shield'&&typeof value==='boolean'
  if(key==='dropPulse')return visual==='bleed'&&typeof value==='boolean'
  if(typeof value==='string')return controls.options.some(id=>key===id&&Object.hasOwn(choices[id],value))
  return typeof value==='number'&&Number.isInteger(value)&&controls.fields.some(
    ([id,,min,max])=>key===id&&value>=min&&value<=max)
}
