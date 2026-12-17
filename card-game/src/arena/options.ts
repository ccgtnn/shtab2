export type Device='desktop'|'phone'
export const device=(w:number,h:number):Device=>w<h?'phone':'desktop'
export const presets={A:'Классика',B:'Фланги',C:'Компактная'}
const shift=<K extends string>(key:K,title:string)=>[
  [`${key}X`,title+' · X',-40,40,0],[`${key}Y`,title+' · Y',-25,25,0]
] as const
const adjustable=<K extends string>(key:K,title:string)=>[
  [key,title+' · размер',50,160,100],...shift(key,title)
] as const
export const groups={
  'Прицеливание':[
    ['attackStyle','Атака',0,3,1],['spellStyle','Заклинание',0,3,3],
    ['aimScale','Размер стрелки',60,145,100],['aimGlow','Свечение',0,180,100],
    ['aimSpeed','Скорость',25,200,100],['aimBend','Упругость',0,150,80],
    ['aimParticles','Частицы',0,1,1]],
  'Удар':[
    ['strikeMode','Траектория',0,2,2],['strikeWeight','Сила удара',0,2,1],
    ['strikeBend','Изгиб дуги',0,150,100],['strikeLean','Наклон',0,150,100],
    ['strikeTrail','След',0,150,100],['strikeShake','Встряска',0,150,100],
    ['strikeSparks','Частицы',0,150,100]],
  'Отряды':[
    ['unit','Размер отрядов',50,125,100],['gap','Между рядами',50,150,100],
    ['pitch','Шаг по горизонтали',60,165,100],['zig','Шахматный шаг',65,150,100],
    ['ally','Свой ряд на старте',0,7,4],['foe','Ряд соперника',0,7,3]],
  'Положение рядов':[...shift('allies','Свои'),...shift('enemies','Соперник'),['center','Центр поля · Y',-15,15,0]],
  'Герои':[['hero','Размер героев',55,130,100],...shift('player','Свой герой'),...shift('enemy','Вражеский герой')],
  'Своя рука':[['hand','Карт на старте',0,10,5],['cards','Размер карт',50,115,100],
    ['cardGap','Между картами',0,16,4,'px'],['lineGap','Между рядами',0,24,4,'px'],
    ['handX','Вся рука · X',-35,35,0],['lift','Отступ снизу',0,12,1]],
  'Рука соперника':[['back','Карт в руке',0,10,5],...adjustable('cover','Рубашки'),['fan','Шаг веера',40,150,100],['tilt','Наклон',0,150,100]],
  'Мана и колоды':[...adjustable('mana','Мана'),...adjustable('deck','Колода')],
  'Оружие и сила героя':[...adjustable('weapon','Оружие'),...adjustable('power','Сила героя')],
  'Ход и таймер':[...adjustable('endTurn','Конец хода'),...adjustable('timer','Таймер')],
  'Кнопки арены':[...adjustable('history','История'),...adjustable('switcher','Вариант')]
} as const
export const ranges=Object.values(groups).flat()
export type Field=typeof ranges[number][0]
export type Options=Record<Field,number>&{kind:keyof typeof presets}
export function read(raw:string|null,d:Device='desktop'):Options{
  const s:Options={kind:'C'} as Options
  for(const [key,,,,value] of ranges)s[key]=value
  if(d==='phone')Object.assign(s,{
    unit:120,gap:79,pitch:92,zig:65,ally:4,foe:7,hero:90,enemyY:1,
    hand:10,back:10,cover:106,coverY:1,fan:96,manaY:-1,deck:120,
    weaponX:-1,powerX:1,historyX:1,switcherX:-1
  })
  else Object.assign(s,{
    unit:125,gap:101,pitch:89,ally:4,foe:7,alliesY:-1,enemiesY:1,playerY:-1,enemyY:1,
    hand:10,cards:93,cardGap:6,lift:2,back:10,fan:101,mana:110,deck:132,
    endTurn:133,timer:122,timerY:-1,history:119,switcherY:1
  })
  try{
    const v=JSON.parse(raw??'null')
    if(v&&typeof v.kind==='string'&&Object.hasOwn(presets,v.kind))s.kind=v.kind
    for(const [key,,lo,hi] of ranges)if(Number.isInteger(v?.[key]))s[key]=Math.min(hi,Math.max(lo,v[key]))
  }catch{}
  return s
}
