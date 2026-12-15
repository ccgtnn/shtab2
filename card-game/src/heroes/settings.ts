export const variants={A:'Арена',B:'Минимализм',C:'Фэнтези',D:'VoidBreakers'}
export const faces={serafina:'Серафина',irga:'Ирга'}
export const fields=[
  ['hp','Здоровье',1,100,1,''],
  ['attack','Атака',0,100,1,''],
  ['armor','Броня',0,100,1,''],
  ['size','Размер героя',70,140,1,'%'],
  ['frame','Рамка',50,150,1,'%'],
  ['glow','Свечение',0,100,1,'%'],
  ['icons','Значки',80,120,1,'%'],
  ['digits','Цифры',75,125,1,'%'],
  ['x','Значки X',-14,14,1,''],
  ['y','Значки Y',-14,14,1,''],
  ['shield','Щит',80,120,1,'%'],
  ['ax','Щит X',-12,12,1,''],
  ['ay','Щит Y',-12,12,1,''],
] as const
export const defaults={
  variant:'D' as keyof typeof variants,face:'serafina' as keyof typeof faces,ally:true,
  hp:30,attack:0,armor:0,size:100,frame:100,glow:45,
  icons:100,digits:100,x:0,y:0,shield:100,ax:0,ay:0,
}
export type Settings=typeof defaults

export function restore(saved:Partial<Settings>|null){
  const result={...defaults}
  if(!saved)return result
  for(const [name,,min,max] of fields){
    const n=saved[name]
    if(typeof n==='number'&&Number.isInteger(n)&&n>=min&&n<=max)result[name]=n
  }
  if(typeof saved.ally==='boolean')result.ally=saved.ally
  if(typeof saved.face==='string'&&Object.hasOwn(faces,saved.face))result.face=saved.face
  if(typeof saved.variant==='string'&&Object.hasOwn(variants,saved.variant))result.variant=saved.variant
  return result
}
