import {creature,spell} from './recipes.ts'
import type {Recipe} from '../domain/effects/model.ts'
import type {Rarity} from '../domain/factions.ts'

function bounce(side:'ally'|'enemy',amount:number){
  return spell({action:'sequence',target:'chosenUnit',filter:{side,health:'any'},steps:[{op:'returnHand',amount}]})
}
const recipes={
  'vb2-mirage-01':creature([],{when:'hitHero',steps:[{action:'draw',target:'deck',amount:1}]}),
  'vb2-mirage-02':spell({action:'damage',target:'chosenUnit',amount:2,filter:{side:'either',health:'full'}}),
  'vb2-mirage-03':creature(['cloak'],{when:'enter',steps:[{action:'combo',target:'self',mode:'buff',amount:1}]}),
  'vb2-mirage-04':bounce('ally',-2),
  'vb2-mirage-05':creature([],{when:'enter',steps:[{action:'combo',target:'self',mode:'draw',amount:2}]}),
  'vb2-mirage-06':spell({action:'damage',target:'chosenCharacter',amount:2,previous:{filter:'any',amount:4}}),
  'vb2-mirage-07':creature([],{when:'spellCast',steps:[{action:'draw',target:'deck',amount:1}]}),
  'vb2-mirage-08':creature([],{when:'enter',steps:[{action:'combo',target:'self',mode:'perCard',amount:2}]}),
  'vb2-mirage-09':creature([],{when:'cardPlayed',played:'secret',steps:[
    {action:'attack',target:'self',duration:'board',amount:1},{action:'growth',target:'self',amount:1}]}),
  'vb2-mirage-10':spell({action:'secret',target:'free',mode:'redirect'}),
  'vb2-mirage-11':spell({action:'secret',target:'free',mode:'copy'}),
  'vb2-mirage-12':spell({action:'secret',target:'free',mode:'return',delta:-2}),
  'vb2-mirage-13':spell({action:'secret',target:'free',mode:'ambush',template:'cobra'}),
  'vb2-mirage-14':creature([],{when:'enter',steps:[{action:'playSecret',target:'free'}]}),
  'vb2-mirage-15':creature([],{when:'secretTriggered',steps:[{action:'retaliate',target:'randomEnemy',amount:3}]}),
  'vb2-mirage-16':creature([],{when:'secretTriggered',perTurn:1,steps:[{action:'rearm',target:'free'}]}),
  'vb2-mirage-17':spell({action:'weaponBuff',target:'free',amount:2}),
  'vb2-mirage-18':spell({action:'sequence',target:'free',steps:[{op:'damage',scope:'enemies',amount:1},{op:'draw',amount:1}]}),
  'vb2-mirage-19':bounce('enemy',0),
  'vb2-mirage-20':spell({action:'destroy',target:'chosenUnit',filter:{side:'enemy',health:'any'}})
} satisfies Record<string,Recipe>

const rarities:Record<keyof typeof recipes,Rarity>={
  'vb2-mirage-01':'common','vb2-mirage-02':'common','vb2-mirage-03':'common','vb2-mirage-04':'rare',
  'vb2-mirage-05':'rare','vb2-mirage-06':'common','vb2-mirage-07':'epic','vb2-mirage-08':'legendary',
  'vb2-mirage-09':'common','vb2-mirage-10':'rare','vb2-mirage-11':'rare','vb2-mirage-12':'common',
  'vb2-mirage-13':'common','vb2-mirage-14':'epic','vb2-mirage-15':'epic','vb2-mirage-16':'legendary',
  'vb2-mirage-17':'common','vb2-mirage-18':'rare','vb2-mirage-19':'common','vb2-mirage-20':'rare'
}
export const mirage=(Object.keys(recipes) as (keyof typeof recipes)[]).map(art=>({art,recipe:recipes[art],rarity:rarities[art]}))
