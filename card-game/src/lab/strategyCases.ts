import {Match} from '../arena/match.ts'
import type {Card,Creature} from '../domain/cards.ts'
import type {Faction} from '../domain/factions.ts'
import type {CreatureState} from '../domain/creatureStates.ts'
import {discoveryCatalog} from '../release/cardPool.ts'
import {layout} from '../ai/simulator.ts'

type Unit=[number,number,CreatureState?,Creature['tribe']?]
export type Scenario={
  title:string,group:'Защита'|'Комбинации'|'Прогноз',hp?:number,target?:number,
  allies?:Unit[],foes?:Unit[],mana?:number,hand?:(number|Creature)[],power?:boolean,
  rival?:Faction,next?:number,hidden?:number[]
}

export function creature(attack:number,health:number,cost=10):Creature{
  return {kind:'creature',attack,health,cost,name:'Отряд '+attack+'/'+health,art:'06',description:''}
}

// Synthetic exam only. Numbers select second-release fixtures, never AI rules.
// The order and seat of each unit are fixed. No dependency on saved decks.
export const scenarios:readonly Scenario[]=[
  {group:'Защита',title:'Двойная атака за спиной',hp:7,
    allies:[[6,4]],foes:[[2,6],[3,3,{windfury:true}]]},
  {group:'Защита',title:'Яд у ворот',hp:6,
    allies:[[0,9,{taunt:true}],[4,3]],foes:[[1,2,{poison:true}],[7,6]]},
  {group:'Защита',title:'Один заряд холода',hp:6,
    mana:1,hand:[21],foes:[[2,1],[6,7]]},
  {group:'Защита',title:'Последние два кристалла',hp:4,rival:'flawless',next:2,
    mana:2,power:true,hand:[creature(3,3,2)],foes:[[3,4,{divine:true}]]},
  {group:'Защита',title:'Цена второго удара',hp:5,
    allies:[[3,2],[3,2]],foes:[[5,5]]},

  {group:'Комбинации',title:'Два рассечения',target:6,
    mana:3,hand:[146,146,creature(1,5,3)]},
  {group:'Комбинации',title:'Здоровье в запасе',target:9,
    mana:2,hand:[creature(0,6,2),creature(3,3,2),46,47]},
  {group:'Комбинации',title:'Стая к рассвету',target:6,
    mana:2,hand:[183,185,creature(3,4,2)]},
  {group:'Комбинации',title:'Искра в резерве',target:4,
    mana:3,hand:[29,33,creature(1,4,3)]},
  {group:'Комбинации',title:'Щит для двух ударов',target:6,
    mana:2,hand:[{...creature(1,3,2),abilities:{windfury:true}},creature(3,4,2),110]},

  {group:'Прогноз',title:'Угроза инверсии',hp:6,rival:'arcanum',next:2,
    allies:[[3,6]],foes:[[1,6]],hidden:[47]},
  {group:'Прогноз',title:'Вожак среди солдат',hp:6,rival:'flawless',next:3,
    allies:[[3,4]],foes:[[2,1],[1,1,{windfury:true},'beast']],hidden:[185]},
  {group:'Прогноз',title:'Девять из руки',hp:10,rival:'college',next:6,
    allies:[[4,3]],foes:[[1,4]],hidden:[41,42]},
  {group:'Прогноз',title:'Усиленная детонация',hp:6,rival:'college',next:4,
    allies:[[4,3]],foes:[[1,3,{spellPower:1}]],hidden:[29,33]},
  {group:'Прогноз',title:'Удар героя',hp:6,rival:'growth',next:3,
    allies:[[3,2]],foes:[[1,1],[2,3]],hidden:[138]}
]

const pool=discoveryCatalog({})
function card(value:number|Creature):Card{
  if(typeof value!=='number')return value
  const found=pool.find(c=>c.cardId==='VB-B2'+String(value).padStart(6,'0'))
  if(!found||found.kind!=='spell')throw Error('Нет карты экзамена '+value)
  return found
}

export function startScenario(s:Omit<Scenario,'group'>){
  const g=new Match([],100,pool),deck=Array(30).fill(creature(1,1))
  g.startDuel(deck,deck,()=>.99,['legions',s.rival??'legions'])
  const a=g.arena,d=g.duel!
  for(const p of d.players)while(p.hand.cards.length)p.hand.remove()
  d.active.maximum=s.mana??0
  d.active.powerUsed=!s.power
  g.hand.setMana(d.active.maximum)
  d.rival.maximum=(s.next??1)-1
  for(const item of s.hand??[])g.hand.add(card(item))
  for(const item of s.hidden??[])d.rival.hand.add(card(item))
  if(s.hp)a.hurtHero(a.ownHero,30-s.hp)
  if(s.target)a.hurtHero(a.enemyHero,30-s.target)
  for(const side of [0,1] as const){
    for(const [attack,hp,state,tribe] of (side?s.foes:s.allies)??[]){
      const unit={...creature(attack,hp),tribe}
      const id=side?a.spawnOpposite(unit):a.insert(unit,a.row(0).length,true)
      if(id===undefined)throw Error('Нет места для отряда')
      if(state)g.states.grant(id,state)
    }
  }
  layout(g)
  return g
}
