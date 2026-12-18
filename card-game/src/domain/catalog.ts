import type {Card,Creature,CardProfile,UnitAbilities} from './cards.ts'
import {samples} from './spellCards.ts'

function unit(name:string,art:string,cost:number,attack:number,health:number,abilities?:UnitAbilities):Creature{
  return {kind:'creature',name,description:'',art,cost,attack,health,abilities}
}

const tokens={
  damagedGolem:{...unit('Повреждённый голем','08',1,2,1),token:true,cardId:'damagedGolem'},
  gateDefender:{...unit('Защитник врат','01',4,4,4,{taunt:true}),token:true,cardId:'gateDefender'},
  riftCub:{...unit('Детёныш разлома','06',1,2,2),tribe:'beast',token:true,cardId:'riftCub'},
} as const

function spell(key:keyof typeof samples):Card{
  return {kind:'spell',art:key,...samples[key]}
}

function design(profile:CardProfile,card:Card){
  return {...card,profile}
}

// Compatibility templates for saved copies and old rules. The release library supplies the active roster.
const playable={
  wanderer:design({color:'Бирюзовый'},unit('Скиталец','06',2,2,3)),
  steelGuard:design({color:'Багровый'},unit('Стальной страж','12',3,3,4)),
  fireball:design({color:'Фиолетовый'},spell('fireball')),
  voidHunter:design({color:'Бирюзовый',gold:true},unit('Ловчий Бездны','02',6,5,6)),
  spark:design({color:'Багровый'},spell('spark')),
  bolt:design({color:'Фиолетовый'},spell('bolt')),
  chain:design({color:'Бирюзовый'},spell('chain')),
  judgment:design({color:'Багровый',gold:true},spell('judgment')),
  meteor:design({color:'Фиолетовый',gold:true},spell('meteor')),
  tempest:design({color:'Бирюзовый'},spell('tempest')),
  silence:design({color:'Фиолетовый'},spell('silence')),
  ironWatch:design({color:'Фиолетовый'},unit('Железный дозор','13',2,3,5,{charge:true})),
  gatekeeper:design({color:'Бирюзовый'},unit('Хранитель врат','01',2,3,6,{rush:true})),
  stoneGiant:design({color:'Багровый'},unit('Каменный исполин','08',2,2,6,{windfury:true})),
  spellStone:design({color:'Фиолетовый'},unit('Камень · 17','17',2,1,3,{spellPower:1})),
  iceShard:design({color:'Бирюзовый'},{...unit('Ледяной осколок','17',1,2,1),
    description:'Боевой клич: заморозьте персонажа.',
    battlecry:{kind:'freeze',target:'character'}}),
  eyra:design({color:'Багровый'},{...unit('Эйра Велес, Певчая Инея','02',7,5,7),
    legend:true,
    description:'Боевой клич: нанесите 2 урона всем вражеским существам и заморозьте их.',
    battlecry:{kind:'frostWave',damage:2}}),
  healer:design({color:'Фиолетовый'},{...unit('Лекарь пустошей','06',3,3,3),
    description:'Боевой клич: восстановите 3 здоровья персонажу.',
    battlecry:{kind:'heal',target:'character',amount:3}}),
  sergeant:design({color:'Бирюзовый'},{...unit('Сержант-подстрекатель','13',1,1,1),
    description:'Боевой клич: дайте существу +2 к атаке до конца хода.',
    battlecry:{kind:'boost',target:'creature',amount:2}}),
  giantHunter:design({color:'Багровый'},{...unit('Охотник на гигантов','12',4,4,2),
    description:'Боевой клич: уничтожьте существо с атакой 7 или выше.',
    battlecry:{kind:'destroy',target:'creature',minimum:7}}),
  harvestGolem:design({color:'Фиолетовый'},unit('Жатвенный голем','13',3,2,3,{rattle:{kind:'summon',card:tokens.damagedGolem,count:1}})),
  gateSentinel:design({color:'Бирюзовый'},{...unit('Неотступный страж врат','12',6,5,5,{rattle:{kind:'summon',card:tokens.gateDefender,count:1}}),
    legend:true}),
  riftPredator:design({color:'Багровый'},{...unit('Хищник разлома','02',6,6,5,{rattle:{kind:'summon',card:tokens.riftCub,count:2}}),
    tribe:'beast'}),
  risenScout:design({color:'Фиолетовый'},unit('Поднятый разведчик','17',1,1,2,{rattle:{kind:'random',damage:1}})),
  sporeResonator:design({color:'Бирюзовый'},{...unit('Споровый резонатор','17',2,0,3,{aura:{kind:'neighbors',attack:2}}),
    tribe:'spore'}),
  packLeader:design({color:'Багровый'},{...unit('Вожак гончих','06',1,1,1,{aura:{kind:'otherBeasts',attack:1}}),
    tribe:'beast'}),
  shellback:design({color:'Фиолетовый'},{...unit('Панцирник пустошей','08',5,2,5,{aura:{kind:'beastCharge'}}),
    tribe:'beast'}),
  voidShard:design({color:'Бирюзовый'},{...unit('Осколок бездны','13',1,1,3,{taunt:true}),
    tribe:'void'}),
  ombrax:design({color:'Багровый'},{...unit('Омбракс, Сердце Разлома','02',9,9,7,{aura:{kind:'void',attack:2,health:2}}),
    tribe:'void',
    legend:true}),
  conductor:design({color:'Фиолетовый'},{...unit('Безмолвный Дирижёр','17',9,6,6,{aura:{kind:'discount',amount:2}}),
    legend:true}),
}
export type DeckId=keyof typeof playable
export const deckIds=Object.keys(playable) as DeckId[]
export const definitions={...playable,...tokens}
export type Builtin=keyof typeof definitions
export type CardId=Builtin|`VB-${string}`
export function custom(id:string):id is `VB-${string}`{return /^VB-[0-9A-F]{8}$/.test(id)}

export function createCard(cardId:Builtin):Card{
  if(!Object.hasOwn(definitions,cardId))throw Error('Unknown card: '+cardId)
  // Catalog data is JSON. Copy nested effects and summoned cards once at deck creation.
  const copy:Card=JSON.parse(JSON.stringify(definitions[cardId]))
  return {...copy,cardId}
}
