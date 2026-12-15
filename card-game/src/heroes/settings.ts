import {colors} from '../workshop/render.ts'
export type Faction=keyof typeof colors

export const spheres={A:'A · Печать',B:'B · Стекло',C:'C · Чары'}
export const factions=['Разные',...Object.keys(colors)] as const
export const variants={A:'Арена',B:'Минимализм',C:'Фэнтези',D:'VoidBreakers'}
export const faces={serafina:'Серафина',irga:'Ирга'}
export const fields=[
  ['hp','Здоровье',1,100,1,''],
  ['attack','Атака',0,100,1,''],
  ['armor','Броня',0,100,1,''],
  ['secrets','Секреты',0,5,1,''],
  ['mini','Мини-квесты',0,3,1,''],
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
export const defaults={
  variant:'D' as keyof typeof variants,face:'serafina' as keyof typeof faces,ally:true,
  sphere:'C' as keyof typeof spheres,faction:'Разные' as Faction|'Разные',
  secretSize:100,miniSize:100,questSize:100,angle:24,ring:6,
  secrets:0,mini:0,quest:false,progress:3,required:5,
  hp:30,attack:0,armor:0,size:100,frame:100,glow:45,
  icons:100,digits:100,x:0,y:0,shield:100,ax:0,ay:0,
}
export const desktop={...defaults,attack:26,armor:26,digits:88,x:-10,y:-4,ay:12}
export type Settings=typeof defaults

export function restore(saved:Partial<Omit<Settings,'mini'> & {mini:boolean|number}>|null,preset=defaults){
  const result={...preset}
  if(!saved)return result
  for(const [name,,min,max] of fields){
    const n=saved[name]
    if(typeof n==='number'&&Number.isInteger(n)&&n>=min&&n<=max)result[name]=n
  }
  result.progress=Math.min(result.progress,result.required)
  if(typeof saved.mini==='boolean')result.mini=Number(saved.mini)
  if(typeof saved.sphere==='string'&&Object.hasOwn(spheres,saved.sphere))result.sphere=saved.sphere
  if(saved.faction&&factions.includes(saved.faction))result.faction=saved.faction
  if(typeof saved.quest==='boolean')result.quest=saved.quest
  if(typeof saved.ally==='boolean')result.ally=saved.ally
  if(typeof saved.face==='string'&&Object.hasOwn(faces,saved.face))result.face=saved.face
  if(typeof saved.variant==='string'&&Object.hasOwn(variants,saved.variant))result.variant=saved.variant
  return result
}
