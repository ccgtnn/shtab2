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
export const traitControls={
  taunt:{name:'провокации',fields:guardFields,options:['finish']},
  windfury:{name:'ветра',fields:windFields,options:['windColor','windDirection']},
  aura:{name:'ауры',fields:auraFields,options:['auraColor']},
  poison:{name:'яда',fields:poisonFields,options:['poisonColor']},
  lifesteal:{name:'потока жизни',fields:lifeFields,options:['lifestealColor']},
  lifestealMark:{name:'знака похищения жизни',fields:markFields('lifesteal'),options:['lifestealColor','lifestealStyle']},
  rebirthMark:{name:'знака перерождения',fields:markFields('rebirth'),options:['rebirthColor','rebirthStyle']},
  poisonMark:{name:'знака яда',fields:markFields('poison'),options:['poisonColor','poisonStyle']},
  cloak:{name:'маскировки',fields:workshopCloak,options:[]},
  barrier:{name:'рун',fields:[['barrierPower','Яркость рун',0,100],['barrierSpeed','Темп рун',0,200]],options:[]}
} as const
const choices={lifestealColor:hues,lifestealStyle:mounts,rebirthColor:hues,rebirthStyle:mounts,
  finish:finishes,windColor:hues,windDirection:directions,auraColor:hues,poisonColor:hues,poisonStyle:mounts}
type Control=typeof traitControls[keyof typeof traitControls]
type NumericKey=Control['fields'][number][0]
export type TraitOptions=Partial<Record<NumericKey,number>>&{
  [K in keyof typeof choices]?:keyof typeof choices[K]
}

export function controlsFor(visual:string){
  if(Object.hasOwn(traitControls,visual))return traitControls[visual as keyof typeof traitControls]
}
export function validTraitOption(visual:string,key:string,value:unknown){
  const controls=controlsFor(visual)
  if(!controls)return false
  if(typeof value==='string')return controls.options.some(id=>key===id&&Object.hasOwn(choices[id],value))
  return typeof value==='number'&&Number.isInteger(value)&&controls.fields.some(
    ([id,,min,max])=>key===id&&value>=min&&value<=max)
}
