export const archetypes={machine:'Военная машина',fanatics:'Фанатики Солнца',expansion:'Разрастание',swarm:'Споровый рой',blades:'Песчаные клинки',court:'Зеркальный двор',awakening:'Пробуждение Спящего',ritual:'Кровавый ритуал',tamers:'Укротители',trophies:'Охотники за трофеями',shared:'Общие',hounds:'Гончие',mammoths:'Чёрные мамонты',ice:'Лёд',flame:'Пламя',genesis:'Генезис',memory:'Мнемозина'}
export const schools={none:'Без школы',fire:'Огонь',ice:'Лёд',water:'Вода',air:'Воздух'}
export const factions={
  arcanum:{name:'Арканум',color:'#926BBB',paths:['genesis','memory']},
  sun:{name:'Орден Солнца',color:'#C58C32',paths:['machine','fanatics']},
  legions:{name:'Вольные легионы',color:'#94394F',paths:['hounds','mammoths']},
  college:{name:'Коллегия стихий',color:'#326CB5',paths:['ice','flame']},
  cult:{name:'Культ Бездны',color:'#663A87',paths:['awakening','ritual']},
  growth:{name:'Поросль',color:'#268456',paths:['expansion','swarm']},
  depths:{name:'Глубинники',color:'#B55C2C',paths:[]},
  mirage:{name:'Мираж',color:'#241E1A',paths:['blades','court']},
  flawless:{name:'Безупречные',color:'#329CCC',paths:['tamers','trophies']}
} as const satisfies Record<string,{name:string,color:string,paths:readonly (keyof typeof archetypes)[]}>
export const rarities={common:'Обычная',rare:'Редкая',epic:'Эпическая',legendary:'Легендарная'}
export type Faction='neutral'|keyof typeof factions
export type Archetype=keyof typeof archetypes
export type School=keyof typeof schools
export type Rarity=keyof typeof rarities
export type Identity={faction:Faction,archetype:Archetype,school?:School,rarity:Rarity}
export const factionNames={neutral:'Нейтральная',...Object.fromEntries(Object.entries(factions).map(([id,f])=>[id,f.name]))} as Record<Faction,string>
export function paths(faction:Faction){
  const keys:readonly Archetype[]=faction==='neutral'?[]:factions[faction].paths
  return {shared:archetypes.shared,...Object.fromEntries(keys.map(k=>[k,archetypes[k]]))}
}
const assignments=new Map<string,Faction>([
  ['eyra','college'],['conductor','college'],['silence','depths'],['sporeResonator','depths'],
  ['packLeader','flawless'],['shellback','flawless'],['riftPredator','flawless'],['riftCub','flawless'],
  ['voidShard','cult'],['ombrax','cult'],['risenScout','cult']
])
export function identity(id:string,legend:boolean,patch:Partial<Identity>):Identity{
  const faction=patch.faction??assignments.get(id)??'neutral'
  const archetype=patch.archetype??(id==='eyra'&&faction==='college'?'ice':'shared')
  const rarity=patch.rarity??(legend?'legendary':id==='giantHunter'?'epic':id==='riftPredator'?'rare':'common')
  if(!Object.hasOwn(paths(faction),archetype))throw Error('Архетип не принадлежит фракции')
  return {faction,archetype,rarity,...(patch.school?{school:patch.school}:{})}
}
export function tint(card:Partial<Identity>){
  return !card.faction||card.faction==='neutral'?'#525969':factions[card.faction].color
}
