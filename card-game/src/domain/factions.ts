export const classes={
  warrior:['Воин','#1E4F9C'],paladin:['Паладин','#4A7FD4'],
  mage:['Маг','#13877F'],priest:['Жрец','#7FC8C2'],
  hunter:['Охотник','#B8862E'],engineer:['Инженер','#D6CFBF'],
  rogue:['Разбойник','#B5541F'],demonHunter:['Охотник на демонов','#B8322A'],
  shaman:['Шаман','#6A9A32'],druid:['Друид','#3F6B38'],
  warlock:['Чернокнижник','#6B3FB0'],deathKnight:['Рыцарь смерти','#3A3570']
} as const
export const factions={
  protectorate:{name:'Протекторат',classes:['warrior','paladin']},
  choir:{name:'Безмолвный хор',classes:['mage','priest']},
  flawless:{name:'Безупречные',classes:['hunter','engineer']},
  captains:{name:'Вольные капитаны',classes:['rogue','demonHunter']},
  growth:{name:'Поросль',classes:['shaman','druid']},
  void:{name:'Пустота',classes:['warlock','deathKnight']}
} as const satisfies Record<string,{name:string,classes:readonly (keyof typeof classes)[]}>
export const rarities={common:'Обычная',rare:'Редкая',epic:'Эпическая',legendary:'Легендарная'}
export type Faction='neutral'|keyof typeof factions
export type Job='shared'|keyof typeof classes
export type Rarity=keyof typeof rarities
export type Identity={faction:Faction,job:Job,rarity:Rarity}

const assignments:Record<string,Exclude<Job,'shared'>>={
  eyra:'mage',conductor:'mage',silence:'shaman',sporeResonator:'shaman',
  packLeader:'hunter',shellback:'hunter',riftPredator:'hunter',riftCub:'hunter',
  voidShard:'warlock',ombrax:'warlock',risenScout:'deathKnight'
}
const home=new Map<Job,Faction>()
for(const [key,f] of Object.entries(factions))for(const job of f.classes)home.set(job,key as Faction)

export function identity(id:string,legend:boolean,patch:Partial<Identity>):Identity{
  const original=assignments[id]??'shared'
  const faction=patch.faction??home.get(original)??'neutral'
  const job=patch.job??(home.get(original)===faction?original:'shared')
  const rarity=patch.rarity??(legend?'legendary':id==='giantHunter'?'epic':id==='riftPredator'?'rare':'common')
  if(job!=='shared'&&(faction==='neutral'||!factions[faction].classes.some(c=>c===job)))
    throw Error('Класс не принадлежит фракции')
  return {faction,job,rarity}
}
export function tint(card:Partial<Identity>){
  if(!card.faction||card.faction==='neutral')return '#525969'
  const job=card.job&&card.job!=='shared'?card.job:factions[card.faction].classes[0]
  return classes[job][1]
}
