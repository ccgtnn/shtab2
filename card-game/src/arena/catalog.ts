import {faces} from '../creatures/settings.ts'
import type {UnitAbilities,Card,Creature} from '../domain/cards.ts'
import {samples} from './spells.ts'

function unit(art:keyof typeof faces,cost:number,attack:number,health:number,abilities?:UnitAbilities):Creature{
  return {kind:'creature',name:faces[art],description:'',art,cost,attack,health,abilities}
}
function spell(key:keyof typeof samples):Card{
  return {kind:'spell',art:key,...samples[key]}
}

// Fixed demo costs and stats, independent of each card's position in the hand.
export function catalog():Card[]{
  const scrap={...unit('08',1,2,1),name:'Повреждённый голем'}
  const sentinel={...unit('01',4,4,4,{taunt:true}),name:'Защитник врат'}
  const cub={...unit('06',1,2,2),name:'Детёныш разлома',tribe:'beast' as const}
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
      battlecry:{kind:'frostWave',damage:2}},
    {...unit('06',3,3,3),name:'Лекарь пустошей',description:'Боевой клич: восстановите 3 здоровья персонажу.',
      battlecry:{kind:'heal',target:'character',amount:3}},
    {...unit('13',1,1,1),name:'Сержант-подстрекатель',description:'Боевой клич: дайте существу +2 к атаке до конца хода.',
      battlecry:{kind:'boost',target:'creature',amount:2}},
    {...unit('12',4,4,2),name:'Охотник на гигантов',description:'Боевой клич: уничтожьте существо с атакой 7 или выше.',
      battlecry:{kind:'destroy',target:'creature',minimum:7}},
    {...unit('13',3,2,3,{rattle:{kind:'summon',card:scrap,count:1}}),name:'Жатвенный голем'},
    {...unit('12',6,5,5,{rattle:{kind:'summon',card:sentinel,count:1}}),legend:true,name:'Неотступный страж врат'},
    {...unit('02',6,6,5,{rattle:{kind:'summon',card:cub,count:2}}),name:'Хищник разлома',tribe:'beast'},
    {...unit('17',1,1,2,{rattle:{kind:'random',damage:1}}),name:'Поднятый разведчик'},
    {...unit('17',2,0,3,{aura:{kind:'neighbors',attack:2}}),name:'Споровый резонатор',tribe:'spore'},
    {...unit('06',1,1,1,{aura:{kind:'otherBeasts',attack:1}}),name:'Вожак гончих',tribe:'beast'},
    {...unit('08',5,2,5,{aura:{kind:'beastCharge'}}),name:'Панцирник пустошей',tribe:'beast'},
    {...unit('13',1,1,3,{taunt:true}),name:'Осколок бездны',tribe:'void'},
    {...unit('02',9,9,7,{aura:{kind:'void',attack:2,health:2}}),legend:true,name:'Омбракс, Сердце Разлома',tribe:'void'},
    {...unit('17',9,6,6,{aura:{kind:'discount',amount:2}}),legend:true,name:'Безмолвный Дирижёр'}
  ]
}
