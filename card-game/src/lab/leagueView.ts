import type {Archive,League} from '../ai/archive.ts'
import {standings} from './league.ts'
import {profiles} from './schedule.ts'

const name=(path:string)=>profiles.find(p=>p.id===path)?.name??path
function render(result:League){
  const ranking=document.getElementById('ranking')!
  const expanded=new Set(Array.from(ranking.querySelectorAll('details[open]'),el=>el.getAttribute('data-path')))
  ranking.replaceChildren()
  const rounds=result.matches.length*2/profiles.length
  document.getElementById('round')!.textContent='Сыграно туров '+rounds+' из 15 · победы / поражения / ничьи · очки'
  for(const row of standings(result)){
    const detail=document.createElement('details'),summary=document.createElement('summary')
    detail.dataset.path=row.path
    detail.open=expanded.has(row.path)
    const pilot=row.id?'№'+row.id:'тактик'
    const label=document.createElement('span'),points=document.createElement('strong')
    label.textContent=row.rank+'. '+name(row.path)+' · '+pilot
    points.textContent=row.points.toLocaleString('ru')
    summary.append(label,[row.w,row.l,row.d].join(' / '),points)
    const note=document.createElement('p')
    note.textContent='Очки первым ходом — '+row.first+', вторым — '+row.second+'. Ниже очки за каждую партию в том же порядке.'
    detail.append(summary,note)
    const i=result.players.findIndex(p=>p.path===row.path)
    for(const {a,b,seed,scores} of result.matches){
      if(i!==a&&i!==b)continue
      const pair=i===a?scores:[1-scores[1],1-scores[0]]
      const line=document.createElement('div')
      line.textContent=name(result.players[i===a?b:a].path)+' · '+pair.join(' / ')+' · код '+seed
      detail.append(line)
    }
    ranking.append(detail)
  }
}

export function showLeague(state:Archive,live?:League){
  const list=state.leagues?.slice().reverse()??[]
  const section=document.getElementById('league')!
  section.hidden=!live&&!list.length
  if(section.hidden)return
  const select=document.getElementById('season') as HTMLSelectElement
  select.hidden=!!live
  if(live)return render(live)
  select.replaceChildren(...list.map((s,i)=>new Option((i+1)+'. Код '+s.code+' · поиск '+s.budget,String(i))))
  select.onchange=()=>render(list[select.selectedIndex])
  render(list[0])
}
