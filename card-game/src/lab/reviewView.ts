import type {Archive} from '../ai/archive.ts'
import type {Miss,Review} from '../ai/replay.ts'
import {profiles} from './schedule.ts'

type Open=(miss:Miss)=>void
function render(review:Review,open:Open){
  const {misses,checked,skipped,games}=review
  const a=misses.filter(m=>!m.participant).length
  document.getElementById('reviewStats')!.textContent='А — '+review.label+' · Б — '+review.opponent+'. Партий — '+games+' · проверено решений — '+checked+
    ' · пропущено из-за секретов — '+skipped+'. Найдено ходов с упущенной победой у А — '+a+
    ', у Б — '+(misses.length-a)+'. Поиск до '+review.limit+' позиций на решение может пропустить комбинации.'
  const list=document.getElementById('mistakes')!
  list.replaceChildren()
  const groups=new Map<string,Miss[]>()
  for(const m of misses){
    const key=JSON.stringify([m.position,m.actual,m.solution])
    const group=groups.get(key)
    if(group)group.push(m)
    else groups.set(key,[m])
  }
  for(const group of groups.values()){
    const miss=group[0]
    const {position,seat,turn,actual,steps}=miss
    const name=profiles.find(p=>p.id===position.decks[seat])?.name
    const row=document.createElement('article'),label=document.createElement('strong')
    const games=group.map(m=>'№'+m.game+' ('+(m.participant?'Б':'А')+')').join(', ')
    label.textContent=games+' · ход '+turn+' · '+name
    const note=document.createElement('p'),play=document.createElement('button')
    note.textContent='Код '+position.seed+' · решение бота — '+actual
    play.textContent='Решить самому'
    play.onclick=()=>{
      try{open(miss)}catch{note.textContent='Не удалось восстановить позицию этой версии.'}
    }
    const detail=document.createElement('details'),summary=document.createElement('summary')
    summary.textContent='Показать победную линию'
    const moves=document.createElement('ol')
    for(const step of steps){
      const item=document.createElement('li')
      item.textContent=step
      moves.append(item)
    }
    detail.append(summary,moves)
    row.append(label,note,play,detail)
    list.append(row)
  }
}

export function showReviews(state:Archive,open:Open){
  const reviews=state.reviews?.slice().reverse()??[]
  document.getElementById('analysis')!.hidden=!reviews.length
  if(!reviews.length)return
  const select=document.getElementById('reviewList') as HTMLSelectElement
  select.replaceChildren(...reviews.map((r,i)=>new Option((i+1)+'. Код '+r.seed+' · поиск '+r.budget+' · партий '+r.games)))
  select.onchange=()=>render(reviews[select.selectedIndex],open)
  render(reviews[0],open)
}
