import {special,modes,type Mode} from '../domain/effects/reinforcement.ts'
import {reinforcements} from '../domain/reinforcements.ts'
import type {Edits} from '../domain/edits.ts'
import type {Recipe} from '../domain/effects/model.ts'
import {templates} from '../domain/effects/creation.ts'
import {creature,spell} from './recipes.ts'

const grow=()=>[{action:'attack',target:'self',amount:1,duration:'board'} as const,
  {action:'growth',target:'self',amount:1} as const]
function ability(mode:Mode){
  const when=modes[mode][0],step=special(mode)
  return when==='play'?spell(step):creature([],{when,steps:[step]})
}
const recipes:Partial<Record<number,Recipe>>={
  2:{...creature([]),trait:'boarding'},
  4:ability('siege'),6:ability('frostArmor'),8:ability('ignite'),11:ability('weaken'),15:ability('revenge'),
  17:{...creature([]),trait:'pack',passive:{tribe:'beast'}},
  19:ability('trophy'),23:ability('flank'),25:{...creature([]),trait:'awaken'},
  27:ability('infect'),28:ability('absorb'),29:ability('forge'),30:ability('dance'),
  40:ability('dispel'),41:ability('shatter'),44:ability('swap'),45:ability('fill'),
  1:creature([],{when:'enter',steps:[{action:'draw',target:'search',amount:1,kind:'weapon'}]}),
  3:spell({action:'sequence',target:'chosenUnit',steps:[{op:'damage',amount:{from:'armor',factor:1}}]}),
  5:creature([],{when:'enter',steps:[{action:'freeze',target:'chosenUnit',filter:{side:'enemy',health:'any'}}]}),
  7:spell({action:'ashDraw',target:'free',amount:1}),
  9:creature(['taunt']),
  10:spell({action:'sequence',target:'free',steps:[{op:'allies',amount:2},{op:'draw',amount:1}]}),
  12:creature([],{when:'cardPlayed',played:'foreign',steps:grow()}),
  13:creature([],{when:'enter',steps:[{action:'draw',target:'search',amount:1,kind:'creature',tribe:'tentacle'}]}),
  14:spell({action:'groupStats',target:'allUnits',attack:2,health:2,duration:'board',filter:{side:'ally',health:'any',tribe:'tentacle'}}),
  16:creature([],{when:'heroDamaged',steps:[{action:'create',target:'free',zone:'board',amount:1,token:templates.tentacle}]}),
  18:creature([],{when:'allyDeath',fallen:'beast',steps:[{action:'draw',target:'deck',amount:1}]}),
  20:spell({action:'sequence',target:'chosenUnit',steps:[{op:'damage',amount:1},{op:'damage',amount:1},{op:'damage',amount:1}]}),
  21:creature([],{when:'allyDeath',fallen:'soldier',steps:grow()}),
  22:spell({action:'soldierDraw',target:'free',amount:3}),
  24:creature([],{when:'shieldLost',steps:[{action:'retaliate',target:'randomEnemy',amount:2}]}),
  26:creature([],{when:'enter',steps:[{action:'damage',target:'chosenUnit',amount:4}]}),
  31:spell({action:'secret',target:'free',mode:'repel',delta:2}),
  32:creature([],{when:'secretTriggered',steps:[{action:'draw',target:'deck',amount:1}]}),
  37:creature(['rush']),
  38:{...creature([]),auras:[{kind:'neighbors',attack:1}]},
  39:{...creature([],{when:'death',steps:[{action:'draw',target:'deck',amount:2}]}),passive:{tribe:'machine'}},
  43:{...creature([],{when:'enter',steps:[{action:'create',target:'chosenUnit',zone:'board',amount:1,stats:{attack:1,health:1},filter:{side:'ally',health:'any'}}]}),passive:{tribe:'machine'}},
  42:{...creature([],{when:'enter',steps:[{action:'destroy',target:'allOthers',filter:{side:'either',health:'any',limit:{stat:'attack',op:'max',value:1}}}]}),passive:{tribe:'machine'}}
}

export const reinforcementEdits:Edits={}
for(const {slot,id,faction,archetype,name,cost,stats,rarity} of reinforcements){
  const recipe=recipes[slot]
  if(!recipe)continue
  const [attack,health]=stats.split('/').map(Number)
  reinforcementEdits[id]={releaseId:'VB2-'+id.slice(-3),faction,archetype,name,cost,rarity,recipe,
    ...(slot===7?{school:'fire' as const}:{}),...(stats?{template:'blank',attack,health}:{template:'spark'})}
}
