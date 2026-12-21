import type {Challenge} from './puzzles.ts'

// Scripted openings, with no future commands or solutions.
export const exam:Challenge[]=[
  {id:'deal-223-19',title:'Три температуры',level:'Средняя',goal:'clear',set:'exam',
    hint:'После массового урона сравните здоровье выживших. Сила героя поможет сэкономить ману.',
    position:{"version":1,"rules":"VB-0.15.0","seed":223,"decks":["flame","fanatics"],"moves":[
      null,null,null,null,
      null,null,null,{"kind":"summon","id":1,"to":-1,"slot":0},
      null,null,{"kind":"summon","id":7,"to":16,"slot":1},null,
      null,{"kind":"summon","id":8,"to":-1,"slot":2},null,null,
      null,null,null,
    ]}},
  {id:'deal-636-23',title:'Пятый в стае',level:'Сложная',goal:'win',set:'exam',
    hint:'Усиление действует только на тех зверей, которые уже на поле. Кто ещё успеет атаковать в этот ход?',
    position:{"version":1,"rules":"VB-0.15.0","seed":636,"decks":["tamers","ice"],"moves":[
      null,null,{"kind":"cast","id":4,"to":-1},null,
      null,{"kind":"attack","id":16,"to":14},{"kind":"cast","id":6,"to":-1},null,
      null,{"kind":"attack","id":16,"to":14},{"kind":"attack","id":17,"to":14},{"kind":"attack","id":18,"to":14},
      {"kind":"attack","id":19,"to":14},{"kind":"power","to":-1},null,null,
      {"kind":"attack","id":16,"to":14},{"kind":"attack","id":17,"to":14},{"kind":"attack","id":18,"to":14},{"kind":"attack","id":19,"to":14},
      {"kind":"power","to":-1},null,null,
    ]}},
  {id:'deal-628-31',title:'Цена бастиона',level:'Сложная',goal:'win',set:'exam',
    hint:'Учитывайте броню героя. Атаку защитника можно обратить против его хозяина.',
    position:{"version":1,"rules":"VB-0.15.0","seed":628,"decks":["trophies","mammoths"],"moves":[
      {"kind":"summon","id":4,"to":-1,"slot":0},null,null,{"kind":"attack","id":16,"to":14},
      {"kind":"power","to":-1},null,null,{"kind":"attack","id":16,"to":14},
      {"kind":"power","to":-1},null,null,{"kind":"attack","id":16,"to":14},
      {"kind":"power","to":-1},null,null,{"kind":"attack","id":16,"to":14},
      {"kind":"power","to":-1},null,null,{"kind":"attack","id":16,"to":14},
      {"kind":"power","to":-1},null,null,{"kind":"attack","id":16,"to":14},
      {"kind":"power","to":-1},null,null,{"kind":"attack","id":16,"to":14},
      null,{"kind":"summon","id":3,"to":-1,"slot":0},null,
    ]}},
  {id:'deal-220-17',title:'Орден за отвагу',level:'Сложная',goal:'clear',set:'exam',
    hint:'Кому на поле не хватает атаки, чтобы попасть под действие Великой чистки?',
    position:{"version":1,"rules":"VB-0.15.0","seed":220,"decks":["fanatics","mammoths"],"moves":[
      null,null,null,null,
      null,{"kind":"summon","id":3,"to":-1,"slot":0},null,null,
      {"kind":"summon","id":4,"to":-1,"slot":1},null,null,null,
      null,null,null,{"kind":"summon","id":11,"to":-1,"slot":2},
      null,
    ]}},
]
