import {creature,spell} from './recipes.ts'
import {templates} from '../domain/effects/creation.ts'
import type {Recipe,CreatureRecipe} from '../domain/effects/model.ts'
import type {Rarity} from '../domain/factions.ts'

function tentacle(keywords:CreatureRecipe['keywords']):CreatureRecipe{
  return {...creature(keywords),passive:{tribe:'tentacle'}}
}
function blood(amount:number){
  return creature([],{when:'enter',steps:[{action:'selfHit',target:'ownHero',amount}]})
}

const recipes={
  'vb2-cult-01':spell({action:'summonQuest',target:'free',amount:6,tribe:'tentacle',reward:'sleeper'}),
  'vb2-cult-02':creature([],{when:'death',steps:[{action:'create',target:'free',zone:'board',amount:1,token:templates.tentacle}]}),
  'vb2-cult-03':spell({action:'skipDraw',target:'chosenUnit',amount:1}),
  'vb2-cult-04':tentacle(['taunt']),
  'vb2-cult-05':spell({action:'hurtSpawn',target:'free',amount:3,count:2,template:'tentacle'}),
  'vb2-cult-06':tentacle(['poison']),
  'vb2-cult-07':creature([],{when:'summoned',summoned:'tentacle',steps:[{action:'heal',target:'ownHero',amount:2}]}),
  'vb2-cult-08':spell({action:'destroyShuffle',target:'chosenUnit',amount:3,insert:'nightmare'}),
  'vb2-cult-09':blood(2),
  'vb2-cult-10':spell({action:'sacrificeDraw',target:'chosenUnit',amount:2}),
  'vb2-cult-11':creature([],{when:'heroDamaged',steps:[
    {action:'attack',target:'self',duration:'board',amount:1},{action:'growth',target:'self',amount:1}]}),
  'vb2-cult-12':spell({action:'hurtBuff',target:'chosenUnit',amount:3,value:3}),
  'vb2-cult-13':tentacle(['lifesteal']),
  'vb2-cult-14':creature([],{when:'allyDeath',steps:[{action:'heal',target:'ownHero',amount:2}]}),
  'vb2-cult-15':blood(5),
  'vb2-cult-16':creature([],{when:'heroDamaged',steps:[{action:'reflect',target:'enemyHero'}]}),
  'vb2-cult-17':spell({action:'killHeal',target:'chosenUnit',amount:2,value:2}),
  'vb2-cult-18':spell({action:'pickTop',target:'free',amount:3}),
  'vb2-cult-19':spell({action:'waveSelf',target:'free',amount:3}),
  'vb2-cult-20':spell({action:'wipeSelf',target:'free',amount:5})
} satisfies Record<string,Recipe>

const rarities:Record<keyof typeof recipes,Rarity>={
  'vb2-cult-01':'legendary','vb2-cult-02':'common','vb2-cult-03':'common','vb2-cult-04':'common',
  'vb2-cult-05':'rare','vb2-cult-06':'common','vb2-cult-07':'rare','vb2-cult-08':'epic',
  'vb2-cult-09':'common','vb2-cult-10':'common','vb2-cult-11':'rare','vb2-cult-12':'rare',
  'vb2-cult-13':'common','vb2-cult-14':'rare','vb2-cult-15':'epic','vb2-cult-16':'legendary',
  'vb2-cult-17':'common','vb2-cult-18':'rare','vb2-cult-19':'rare','vb2-cult-20':'epic'
}
export const cult=(Object.keys(recipes) as (keyof typeof recipes)[]).map(art=>({art,recipe:recipes[art],rarity:rarities[art]}))
