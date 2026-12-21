import {creature,spell} from './recipes.ts'
import {templates,type Creation} from '../domain/effects/creation.ts'
import type {CreatureRecipe,Effect,Recipe} from '../domain/effects/model.ts'
import type {Rarity} from '../domain/factions.ts'

function beast(...effects:Effect[]):CreatureRecipe{
  return {...creature([],...effects),passive:{tribe:'beast'}}
}
function summon(key:string,amount:number):Creation{
  return {action:'create',target:'free',zone:'board',amount,token:templates[key]}
}

const recipes={
  'vb2-flawless-01':beast({when:'death',steps:[summon('spiketail',1)]}),
  'vb2-flawless-02':creature([],{when:'enter',steps:[{action:'buffUnit',target:'chosenUnit',amount:1,filter:{side:'ally',health:'any',tribe:'beast'}}]}),
  'vb2-flawless-03':spell(summon('predator',2)),
  'vb2-flawless-04':beast({when:'enter',steps:[{action:'chargeWith',target:'self',tribe:'beast'}]}),
  'vb2-flawless-05':spell({action:'groupStats',target:'allUnits',duration:'turn',attack:2,health:0,filter:{side:'ally',health:'any',tribe:'beast'}}),
  'vb2-flawless-06':{...beast(),auras:[{kind:'otherBeasts' as const,target:'beast' as const,attack:1,health:1}]},
  'vb2-flawless-07':beast({when:'death',steps:[summon('cub',2)]}),
  'vb2-flawless-08':creature([],{when:'enter',steps:[{action:'recruit',target:'free',tribe:'beast',amount:2,maxCost:3}]}),
  'vb2-flawless-09':spell({action:'prey',target:'chosenUnit',amount:1}),
  'vb2-flawless-10':creature([],{when:'enter',steps:[{action:'hunt',target:'chosenUnit',mode:'mark'}]}),
  'vb2-flawless-11':spell({action:'damage',target:'chosenCharacter',amount:3}),
  'vb2-flawless-12':{...creature([]),equipment:[{kind:'trophy' as const,amount:1}]},
  'vb2-flawless-13':creature([],{when:'markedDeath',perTurn:1,steps:[{action:'draw',target:'deck',amount:1}]}),
  'vb2-flawless-14':creature([],{when:'enter',steps:[{action:'hunt',target:'chosenUnit',mode:'hit',amount:3}]}),
  'vb2-flawless-15':spell({action:'markVolley',target:'free',amount:1}),
  'vb2-flawless-16':creature([],{when:'enter',steps:[{action:'hunt',target:'chosenUnit',mode:'execute',amount:5}]}),
  'vb2-flawless-17':spell({if:'matches',target:'chosenUnit',test:{side:'either',health:'wounded'},
    then:[{action:'damage',target:'chosenUnit',amount:3}],else:[{action:'damage',target:'chosenUnit',amount:2}]}),
  'vb2-flawless-18':spell({action:'secret',target:'free',mode:'snare',damage:4}),
  'vb2-flawless-19':spell({action:'secret',target:'free',mode:'interpose',template:'guardian'}),
  'vb2-flawless-20':spell({action:'draw',target:'search',kind:'creature',tribe:'beast',random:true,amount:2})
} satisfies Record<string,Recipe>

const rarities:Record<keyof typeof recipes,Rarity>={
  'vb2-flawless-01':'common','vb2-flawless-02':'common','vb2-flawless-03':'common','vb2-flawless-04':'rare',
  'vb2-flawless-05':'rare','vb2-flawless-06':'rare','vb2-flawless-07':'epic','vb2-flawless-08':'legendary',
  'vb2-flawless-09':'common','vb2-flawless-10':'common','vb2-flawless-11':'common','vb2-flawless-12':'epic',
  'vb2-flawless-13':'rare','vb2-flawless-14':'rare','vb2-flawless-15':'epic','vb2-flawless-16':'legendary',
  'vb2-flawless-17':'common','vb2-flawless-18':'common','vb2-flawless-19':'rare','vb2-flawless-20':'rare'
}
export const flawless=(Object.keys(recipes) as (keyof typeof recipes)[]).map(art=>({art,recipe:recipes[art],rarity:rarities[art]}))
