import type {CreatureRecipe,Effect,Recipe,Step} from '../domain/effects/model.ts'
import {templates,type Creation} from '../domain/effects/creation.ts'
import type {Operation} from '../domain/effects/sequence.ts'

function creature(keywords:CreatureRecipe['keywords'],...effects:Effect[]):CreatureRecipe{
  return {version:3,keywords,auras:[],effects}
}
function spell(step:Step):Recipe{
  return {version:2,keywords:[],effects:[{when:'play',steps:[step]}]}
}
function blessing(attack:number,health=0){
  const steps:Operation[]=[{op:'attack',amount:attack}]
  if(health)steps.push({op:'health',amount:health})
  steps.push({op:'shield',amount:1})
  return spell({action:'sequence',target:'chosenUnit',steps})
}

const fanatics={
  'vb2-sun-09':creature(['divine']),
  'vb2-sun-10':blessing(2),
  'vb2-sun-11':creature(['divine'],{when:'shieldLost',shieldOwner:'self',
    steps:[{action:'attack',target:'self',duration:'board',amount:1}]}),
  'vb2-sun-12':{...creature([]),equipment:[{kind:'inspire' as const,amount:1}]},
  'vb2-sun-13':creature([],{when:'shieldLost',perTurn:1,steps:[{action:'draw',target:'deck',amount:1}]}),
  'vb2-sun-14':blessing(4,4),
  'vb2-sun-15':creature(['taunt','divine'],{when:'death',steps:[{action:'grantShield',target:'randomAllyUnit'}]}),
  'vb2-sun-16':creature(['divine'],{when:'shieldLost',shieldOwner:'other',perTurn:1,
    steps:[{action:'restoreShield',target:'shieldedUnit'}]})
} satisfies Record<string,Recipe>

function soldiers(amount:number):Extract<Creation,{token:unknown}>{
  return {action:'create',target:'free',zone:'board',amount,
    token:{...templates.soldier,keywords:[]}}
}
const recipes={
  'vb2-sun-01':creature([],{when:'death',steps:[soldiers(1)]}),
  'vb2-sun-02':spell(soldiers(2)),
  'vb2-sun-03':{...creature([]),auras:[{kind:'otherBeasts' as const,target:'soldier' as const,attack:1}]},
  'vb2-sun-04':creature([],{when:'enter',steps:[{action:'groupStats',target:'allUnits',attack:1,health:1,
    duration:'board',filter:{side:'ally',health:'any',limit:{stat:'attack',op:'max',value:1}}}]}),
  'vb2-sun-05':creature(['taunt'],{when:'death',steps:[soldiers(3)]}),
  'vb2-sun-06':spell({...soldiers(3),beforeBuff:1}),
  'vb2-sun-07':{...creature([],{when:'turnEnd',steps:[soldiers(2)]}),passive:{tribe:'machine' as const}},
  'vb2-sun-08':{...creature([],{when:'enter',steps:[soldiers(3)]}),
    auras:[{kind:'otherBeasts' as const,target:'soldier' as const,attack:1,health:1,rush:true as const}]},
  ...fanatics,
  'vb2-sun-17':spell({action:'sequence',target:'chosenUnit',steps:[{op:'setPower',amount:1},{op:'draw',amount:1}]}),
  'vb2-sun-18':spell({action:'sequence',target:'chosenCharacter',steps:[{op:'heal',amount:5},{op:'unitBuff',amount:1}]}),
  'vb2-sun-19':spell({action:'damage',target:'allEnemies',amount:2}),
  'vb2-sun-20':spell({action:'destroy',target:'allOthers',filter:{side:'either',health:'any',
    limit:{stat:'attack',op:'min',value:3}}})
} satisfies Record<string,Recipe>

const rarities:Record<keyof typeof recipes,import('../domain/factions.ts').Rarity>={
  'vb2-sun-01':'common','vb2-sun-02':'common','vb2-sun-03':'rare','vb2-sun-04':'rare',
  'vb2-sun-05':'common','vb2-sun-06':'rare','vb2-sun-08':'legendary',
  'vb2-sun-07':'epic','vb2-sun-09':'common','vb2-sun-10':'common',
  'vb2-sun-11':'rare','vb2-sun-12':'rare','vb2-sun-13':'epic','vb2-sun-14':'common',
  'vb2-sun-15':'rare','vb2-sun-16':'legendary','vb2-sun-17':'rare','vb2-sun-18':'common',
  'vb2-sun-19':'common','vb2-sun-20':'epic'
}
export const sun=(Object.keys(recipes) as (keyof typeof recipes)[]).map(art=>({art,recipe:recipes[art],rarity:rarities[art]}))
