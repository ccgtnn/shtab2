import {capacity,type Settings,type Faction} from './settings.ts'

type Card={id:string,kind:'secret'|'quest'|'mini',faction:Faction,art:string,title:string,description:string,cost:number}

const quest:Card={id:'dawn',kind:'quest',faction:'Багровый',art:'01',cost:1,
  title:'Врата рассвета',description:'Задание. Призовите стражей к вратам.'}
const secrets:Card[]=[
  {id:'veil',kind:'secret',faction:'Фиолетовый',art:'02',cost:2,title:'Завеса Бездны',description:'Секрет. Когда враг атакует героя, создайте его призрачную копию.'},
  {id:'echo',kind:'secret',faction:'Бирюзовый',art:'12',cost:3,title:'Стальное эхо',description:'Секрет. Когда ваш страж падёт, верните его в руку.'},
  {id:'spark',kind:'secret',faction:'Багровый',art:'06',cost:1,title:'Тлеющий след',description:'Секрет. Первый вражеский отряд получает 2 урона.'},
  {id:'rift',kind:'secret',faction:'Фиолетовый',art:'13',cost:2,title:'Обман разлома',description:'Секрет. Отразите первое заклинание противника.'},
  {id:'rock',kind:'secret',faction:'Бирюзовый',art:'08',cost:3,title:'Память камня',description:'Секрет. При получении урона призовите исполина.'},
]
const minis:Card[]=[
  {id:'path',kind:'mini',faction:'Бирюзовый',art:'06',cost:1,title:'Тайная тропа',description:'Мини-квест. Разыграйте две карты за ход.'},
  {id:'guard',kind:'mini',faction:'Багровый',art:'13',cost:1,title:'Ночной дозор',description:'Мини-квест. Сохраните дозорного до рассвета.'},
  {id:'giant',kind:'mini',faction:'Фиолетовый',art:'08',cost:1,title:'Пробуждение',description:'Мини-квест. Призовите исполина.'},
]
export const artworks=[...new Set([quest,...secrets,...minis].map(c=>c.art))]

export function instances(s:Settings){
  const faction=s.faction
  return [...(s.quest?[quest]:[]),
    ...secrets.slice(0,s.secrets).map(c=>faction==='Разные'?c:{...c,faction}),
    ...minis.slice(0,s.mini)].slice(0,capacity)
}

export function previewCard(id:string,s:Settings){
  const card=instances(s).find(c=>c.id===id)
  if(!card)return
  if(card.kind==='secret'&&!s.ally){
    return {hidden:true as const,faction:card.faction,title:'Секрет',description:'Содержимое скрыто противником.'}
  }
  const progress=card.kind==='quest'?' Прогресс '+s.progress+' / '+s.required+'.':''
  return {...card,hidden:false as const,description:card.description+progress}
}
