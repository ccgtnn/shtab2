import {faces} from '../creatures/settings.ts'
import type {AttackAbilities,Card,Creature} from '../domain/cards.ts'
import {samples} from './spells.ts'

function unit(art:keyof typeof faces,cost:number,attack:number,health:number,abilities?:AttackAbilities):Creature{
  return {kind:'creature',name:faces[art],description:'',art,cost,attack,health,abilities}
}
function spell(key:keyof typeof samples):Card{
  return {kind:'spell',art:key,...samples[key]}
}

// Fixed demo costs and stats, independent of each card's position in the hand.
export function catalog():Card[]{
  return [
    unit('06',2,2,3),unit('12',3,3,4),spell('fireball'),unit('02',6,5,6),
    spell('spark'),spell('bolt'),spell('chain'),spell('judgment'),spell('meteor'),spell('tempest'),
    ...Array.from({length:4},()=>spell('silence')),
    unit('13',2,3,5,{charge:true}),unit('01',2,3,6,{rush:true}),unit('08',2,2,6,{windfury:true}),
    unit('17',2,1,3,{spellPower:1}),
    {...unit('17',1,2,1),name:'Ледяной осколок',description:'Боевой клич: заморозьте персонажа.',
      battlecry:{kind:'freeze',target:'character'}},
    {...unit('02',7,5,7),legend:true,name:'Эйра Велес, Певчая Инея',
      description:'Боевой клич: нанесите 2 урона всем вражеским существам и заморозьте их.',
      battlecry:{kind:'frostWave',damage:2}}
  ]
}
