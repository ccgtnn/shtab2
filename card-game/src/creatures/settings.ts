export const faces={'01':'Хранитель врат','02':'Ловчий Бездны','06':'Скиталец','08':'Каменный исполин',
  '12':'Стальной страж','13':'Железный дозор','17':'Камень · 17'}
export const frames={A:'Арена',B:'Классическая',C:'Фэнтезийная',D:'VoidBreakers'}
export const styles={A:'Круглые',B:'Объёмные',C:'Символы'}
export const shapes={circle:'Круг',oval:'Овал',card:'Карта'}
export const states={normal:'Обычное',ready:'Готово к атаке',chosen:'Выбрано для атаки',target:'Доступная цель',tired:'Усталость после призыва'}
export const choices={frame:frames,shape:shapes,style:styles,state:states,face:faces,side:{ally:'Союзник',enemy:'Противник'}}
export const groups={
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
export type Settings=SettingsChoices & Record<typeof groups[keyof typeof groups][number][0],number>
export function defaults():Settings{
  return {frame:'B',shape:'circle',style:'B',state:'normal',face:'02',side:'ally',
    size:100,ratio:80,thickness:100,zoom:100,panX:0,panY:0,glow:55,motion:60,speed:100,
    attack:3,hp:12,baseHP:12,maxHP:12,armor:4,icons:100,digits:100,shield:100,
    x:0,y:0,tx:0,ty:0,hx:0,hy:0,ax:0,ay:0}
}
export function restore(saved:Partial<Settings>|null){
  const s=defaults()
  if(!saved)return s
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

export function loadProfile(raw:string|null){
  let saved
  try{saved=JSON.parse(raw??'null')}catch{saved=null}
  const settings=restore(saved?.settings)
  const count:number=Number.isInteger(saved?.count)&&saved.count>=1&&saved.count<=7?saved.count:7
  const edits:Record<number,Partial<Settings>>={}
  for(let i=0;i<14;i++){
    const entry=saved?.edits?.[i]
    if(!entry||typeof entry!=='object')continue
    const clean=restore(entry)
    edits[i]=Object.fromEntries(Object.entries(clean).filter(([k])=>Object.hasOwn(entry,k)))
  }
  return {settings,count,edits}
}
