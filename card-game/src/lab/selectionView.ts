import {champion} from '../ai/champions.ts'
import {title,type Archive} from '../ai/archive.ts'
import {profiles} from './schedule.ts'

export function showSelections(state:Archive){
  const leaders=profiles.map(p=>champion(state,p.id)).filter(Boolean)
  document.getElementById('leaders')!.textContent=leaders.length?leaders.map(title).join(' • '):
    'Пока играет тактик. Для чемпионства нужно подтвердить преимущество на новых раздачах.'
  const history=document.getElementById('selections')!
  history.replaceChildren()
  for(const s of state.selections?.slice(-20).reverse()??[]){
    const detail=document.createElement('details'),summary=document.createElement('summary')
    const candidate=state.models.find(m=>m.id===s.candidate)
    const outcome=s.promoted?'Новый чемпион':s.incumbent?'Остаётся №'+s.incumbent:'Остаётся тактик'
    const stats=s.lessons
    summary.textContent=title(candidate)+' · '+outcome+(stats?.accepted?' · исправлено '+(stats.after-stats.before):'')
    detail.append(summary)
    if(stats){
      const note=document.createElement('p')
      note.textContent='Решено на учебных позициях до и после разбора — '+stats.before+' → '+stats.after+
        ' из '+stats.total+'. '+(stats.accepted?'Новые примеры сохранены.':'Порядок поиска оставлен прежним.')
      detail.append(note)
    }
    for(const [i,r] of s.rounds.entries()){
      const line=document.createElement('p')
      const names=['тактик', 'чемпион №'+s.incumbent]
      line.textContent=(i?'Подтверждение':'Отбор')+' · код '+r.seed+' · поиск '+s.budget+
        ' · очки претендента '+r.scores[0]+' · '+r.against.map((c,j)=>
          names[j]+' '+r.scores[j+1]+' (лучше / хуже / поровну '+[c.better,c.worse,c.tied].join('/')+
          ', p = '+c.p.toPrecision(3)+')').join(' · ')
      detail.append(line)
    }
    history.append(detail)
  }
}
