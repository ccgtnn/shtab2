import {creature,spell} from './recipes.ts'
import type {Recipe} from '../domain/effects/model.ts'
import {templates,type Creation} from '../domain/effects/creation.ts'
import type {Rarity} from '../domain/factions.ts'


function spores(amount:number):Extract<Creation,{token:unknown}>{
  return {action:'create',target:'free',zone:'board',amount,token:{...templates.spore,keywords:[]}}
}
function group(attack:number,health:number,duration:'turn'|'board'){
  return spell({action:'groupStats',target:'allUnits',attack,health,duration,filter:{side:'ally',health:'any'}})
}

const recipes={
  'vb2-growth-01':spell({action:'mana',target:'free',mode:'temporary',amount:1}),
  'vb2-growth-02':creature([],{when:'death',steps:[{action:'draw',target:'search',amount:1,kind:'creature',
    random:true,cost:{op:'min',value:6}}]}),
  'vb2-growth-03':spell({action:'mana',target:'free',mode:'overflow',amount:1,draw:1}),
  'vb2-growth-04':creature(['taunt'],{when:'death',steps:[{action:'mana',target:'free',mode:'empty',amount:1}]}),
  'vb2-growth-05':spell({action:'mana',target:'free',mode:'choice',amount:2,draw:3}),
  'vb2-growth-06':creature(['taunt'],{when:'enter',steps:[{action:'heal',target:'ownHero',amount:5}]}),
  'vb2-growth-07':creature(['rush'],{when:'killUnit',steps:[{action:'healSelf',target:'self',amount:3}]}),
  'vb2-growth-08':creature(['taunt'],{when:'enter',steps:[{action:'copyCards',from:'catalog',side:'ally',target:'free',
    kind:'creature',minCost:7,delta:-3,order:'random',amount:10,copies:1,repeat:true}]}),
  'vb2-growth-09':creature([],{when:'death',steps:[spores(1)]}),
  'vb2-growth-10':spell({...spores(2),emptyDraw:1}),
  'vb2-growth-11':creature([],{when:'enter',steps:[{action:'buffUnit',target:'chosenUnit',amount:1,filter:{side:'ally',health:'any'}}]}),
  'vb2-growth-12':spell({action:'drawByAttack',target:'free',attack:1,amount:3}),
  'vb2-growth-13':group(2,0,'turn'),
  'vb2-growth-14':creature([],{when:'turnEnd',steps:[spores(2)]}),
  'vb2-growth-15':group(2,2,'board'),
  'vb2-growth-16':{...creature([],{when:'enter',steps:[spores(4)]}),
    auras:[{kind:'otherBeasts' as const,target:'spore' as const,attack:2,health:2}]},
  'vb2-growth-17':spell({action:'damageChoice',target:'chosenUnit',amount:3,alternate:1,draw:1}),
  'vb2-growth-18':spell({action:'heroBoost',target:'free',amount:4,armor:4}),
  'vb2-growth-19':spell({action:'damageSpawn',target:'free',amount:2,template:'spore'}),
  'vb2-growth-20':spell({action:'destroySpawn',target:'chosenUnit',amount:2,template:'spore'})
} satisfies Record<string,Recipe>

const rarities:Record<keyof typeof recipes,Rarity>={
  'vb2-growth-01':'common','vb2-growth-02':'rare','vb2-growth-03':'common','vb2-growth-04':'rare',
  'vb2-growth-05':'epic','vb2-growth-06':'common','vb2-growth-07':'rare','vb2-growth-08':'legendary',
  'vb2-growth-09':'common','vb2-growth-10':'common','vb2-growth-11':'common','vb2-growth-12':'rare',
  'vb2-growth-13':'common','vb2-growth-14':'rare','vb2-growth-15':'rare','vb2-growth-16':'legendary',
  'vb2-growth-17':'rare','vb2-growth-18':'common','vb2-growth-19':'epic','vb2-growth-20':'epic'
}
export const growth=(Object.keys(recipes) as (keyof typeof recipes)[]).map(art=>({art,recipe:recipes[art],rarity:rarities[art]}))
