import {champion} from '../ai/champions.ts'
import {latest,title,type Archive,type Entry} from '../ai/archive.ts'
import {profiles} from './schedule.ts'

const select=(id:string)=>document.getElementById(id) as HTMLSelectElement
const mode=select('mode'),a=select('a'),b=select('b'),left=select('left'),right=select('right')
const text=(id:string,s:string)=>document.getElementById(id)!.textContent=s

export function choices(state:Archive,id?:string){
  const entries=state.models
  const path=profiles[Number(a.value)]?.id
  const batch=mode.value==='paths'&&!path
  const opponent=right.value
  const target=mode.value==='paths'?path:undefined
  for(const s of [left,right]){
    s.replaceChildren(new Option(title(),''))
    for(const e of entries.slice().reverse()){
      if(s===left&&mode.value!=='match'&&!batch&&e.model.path!==target)continue
      s.add(new Option(title(e),e.id))
    }
  }
  left.value=id??(mode.value==='paths'&&path?champion(state,path)?.id:entries.at(-1)?.id)??''
  if(left.selectedIndex<0)left.selectedIndex=mode.value==='train'&&left.length>1?1:0
  right.value=opponent
  const count=profiles.filter(p=>latest(entries,p.id)).length
  text('trained',count+' / '+profiles.length)
  profiles.forEach(({name,id},i)=>{
    const model=mode.value==='paths'&&champion(state,id)
    a.options[i+1].text=model?name+' · ★ П'+model.model.generation:name
  })
}

export function profileControls(primary?:Entry,opponent?:Entry){
  const league=mode.value==='league'
  for(const id of ['decks','primary','limits','transfer'])document.getElementById(id)!.hidden=league
  const match=mode.value==='match',special=mode.value==='paths'
  const pin=(s:HTMLSelectElement,entry?:Entry)=>{
    s.disabled=match&&!!entry?.model.path
    if(s.disabled)s.value=String(profiles.findIndex(p=>p.id===entry!.model.path))
  }
  pin(a,primary)
  pin(b,opponent)
  a.options[0].text=special?'Все 16':'Ротация'
  const batch=special&&a.value==='-1'
  text('firstLabel',special?'Архетип':match?'Колода А':'Колода 1')
  text('secondLabel',special?'Противник':match?'Колода Б':'Колода 2')
  text('role',match?'Участник А':batch?'Модель для экспорта':'Исходная модель')
  document.getElementById('reviewLabel')!.hidden=!match
  document.getElementById('opponent')!.hidden=!match
  document.getElementById('cyclesLabel')!.hidden=match
  const pinned=match&&(a.disabled||b.disabled)
  const hint=league?'Каждый архетип играет с каждым дважды со сменой сторон. Всего 240 партий. При отсутствии чемпиона играет тактик. Обучение и отбор отключены.':match?(pinned?'Участники сохраняют свои колоды и меняются очерёдностью хода.':'Результат для участника А. После каждой партии боты меняются колодами и очерёдностью хода.'):
    special?(batch?'Играет чемпион каждого архетипа или тактик. ':'Обучается только выбранный архетип. ')+
      'Отбор после каждого цикла · 60–450 партий против 15 колод, поиск 96.':
    'Общая модель учится на позициях обеих сторон. Отбор после каждого цикла · 60–450 партий против 15 колод, поиск 96.'
  text('hint',hint+(match?' Разбор обеих сторон замедляет серию.':''))
  return {batch}
}
