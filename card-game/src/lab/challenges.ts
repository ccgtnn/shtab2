import {winsExam} from './winsExam.ts'
import {clearsExam} from './clearsExam.ts'
import {exam} from './exam.ts'
import type {Challenge} from './puzzles.ts'


// Fixed replay prefixes only. Keep winning lines in tests.
const training:Challenge[]=[
  {id:'deal-60-42',title:'Шесть против двух',level:'Лёгкая',goal:'clear',set:'training',
    hint:'Сравните здоровье самого крепкого врага с уроном по всему полю.',
    position:{"version":1,"rules":"VB-0.15.0","seed":60,"decks":["hounds","mammoths"],"moves":[
      {"kind":"summon","id":4,"to":-1,"slot":0},null,
      {"kind":"cast","id":5,"to":-1},{"kind":"power","to":-1},
      null,{"kind":"summon","id":1,"to":-1,"slot":1},
      {"kind":"attack","id":16,"to":14},null,
      {"kind":"summon","id":7,"to":-1,"slot":0},null,
      {"kind":"attack","id":16,"to":14},{"kind":"summon","id":2,"to":-1,"slot":3},
      {"kind":"attack","id":17,"to":14},{"kind":"attack","id":18,"to":14},
      null,{"kind":"summon","id":1,"to":-1,"slot":1},
      {"kind":"attack","id":19,"to":16},null,
      {"kind":"attack","id":17,"to":14},{"kind":"attack","id":20,"to":19},
      {"kind":"summon","id":6,"to":-1,"slot":3},{"kind":"attack","id":18,"to":14},
      null,{"kind":"cast","id":2,"to":21},
      {"kind":"cast","id":9,"to":-1},null,
      {"kind":"summon","id":5,"to":14,"slot":1},{"kind":"attack","id":22,"to":14},
      {"kind":"summon","id":3,"to":-1,"slot":2},null,
      {"kind":"summon","id":3,"to":-1,"slot":0},null,
      {"kind":"summon","id":8,"to":-1,"slot":3},null,
      {"kind":"attack","id":25,"to":23},{"kind":"summon","id":4,"to":-1,"slot":1},
      {"kind":"summon","id":8,"to":-1,"slot":2},null,
      {"kind":"attack","id":26,"to":30},{"kind":"summon","id":9,"to":-1,"slot":5},
      {"kind":"equip","id":7},null,
    ]}},
  {id:'deal-58-18',title:'После волны',level:'Средняя',goal:'clear',set:'training',
    hint:'У Ориона на единицу здоровья больше, чем у Архивариуса. Оставьте атаку для добивания.',
    position:{"version":1,"rules":"VB-0.15.0","seed":58,"decks":["genesis","memory"],"moves":[
      null,{"kind":"cast","id":3,"to":-1},
      null,{"kind":"summon","id":1,"to":-1,"slot":0},
      null,null,
      {"kind":"summon","id":6,"to":-1,"slot":1},{"kind":"attack","id":16,"to":14},
      {"kind":"cast","id":2,"to":17},null,
      {"kind":"summon","id":9,"to":-1,"slot":0},null,
      {"kind":"attack","id":17,"to":14},{"kind":"attack","id":16,"to":14},
      null,{"kind":"summon","id":8,"to":-1,"slot":1},
      null,{"kind":"attack","id":17,"to":14},
    ]}},
  {id:'deal-57-42',title:'Последняя искра',level:'Средняя',goal:'win',set:'training',
    hint:'Сложите атаку готовых существ. Недостающий урон можно нанести прямо герою.',
    position:{"version":1,"rules":"VB-0.15.0","seed":57,"decks":["flame","genesis"],"moves":[
      {"kind":"summon","id":3,"to":-1,"slot":0},null,
      {"kind":"cast","id":5,"to":-1},{"kind":"summon","id":2,"to":-1,"slot":0},
      null,{"kind":"power","to":14},
      null,{"kind":"summon","id":7,"to":14,"slot":1},
      {"kind":"attack","id":17,"to":15},null,
      {"kind":"summon","id":1,"to":-1,"slot":1},null,
      {"kind":"attack","id":17,"to":15},{"kind":"attack","id":18,"to":15},
      {"kind":"summon","id":4,"to":-1,"slot":2},null,
      {"kind":"summon","id":6,"to":-1,"slot":2},{"kind":"attack","id":19,"to":17},
      {"kind":"attack","id":16,"to":14},null,
      {"kind":"attack","id":18,"to":15},{"kind":"attack","id":20,"to":15},
      {"kind":"summon","id":6,"to":18,"slot":2},null,
      {"kind":"attack","id":19,"to":14},{"kind":"attack","id":21,"to":18},
      {"kind":"summon","id":2,"to":-1,"slot":3},{"kind":"attack","id":16,"to":14},
      null,{"kind":"attack","id":22,"to":15},
      {"kind":"attack","id":20,"to":15},{"kind":"cast","id":1,"to":20},
      null,{"kind":"attack","id":19,"to":14},
      {"kind":"attack","id":21,"to":14},{"kind":"attack","id":23,"to":14},
      {"kind":"cast","id":4,"to":22},{"kind":"attack","id":16,"to":14},
      null,{"kind":"summon","id":3,"to":-1,"slot":1},
      {"kind":"attack","id":20,"to":15},null,
    ]}},
]
export const independent=[...winsExam,...clearsExam]
export const groups=[
  {title:'Тренировка',tasks:training},
  {title:'Экзамен I',tasks:exam},
  {title:'Экзамен II · Победа',tasks:winsExam},
  {title:'Экзамен II · Зачистка',tasks:clearsExam}
]
export const challenges=groups.flatMap(group=>group.tasks)
