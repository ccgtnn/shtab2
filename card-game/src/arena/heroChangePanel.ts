import {changes,faces} from '../heroes/settings.ts'
import {upcoming} from '../domain/upcoming.ts'
import type {Kind} from '../animation/heroChange.ts'
import type {Art} from './assets.ts'
import type {Match} from './match.ts'
import type {view} from './view.ts'
import {portrait} from './portraits.ts'

export function heroChangePanel(panel:HTMLDialogElement,match:Match,art:Art,draw:ReturnType<typeof view>){
  const box=panel.querySelector<HTMLDetailsElement>('#heroChange')!
  const target=box.querySelector<HTMLSelectElement>('#changeSeat')!
  const face=box.querySelector<HTMLSelectElement>('#changeFace')!
  const kind=box.querySelector<HTMLSelectElement>('#changeStyle')!
  const start=box.querySelector('button')!
  const status=box.querySelector<HTMLElement>('[role=status]')!
  for(const [id,,type,name] of upcoming)if(type==='hero')face.add(new Option(name,id))
  for(const [id,name] of Object.entries(faces))face.add(new Option(name,id))
  for(const [id,name] of Object.entries(changes))kind.add(new Option(id+' · '+name,id))
  box.oninput=()=>{request++;start.disabled=false;status.textContent=''}
  let request=0
  panel.addEventListener('close',()=>{request++;start.disabled=false;status.textContent=''})
  start.onclick=async()=>{
    const token=++request,hand=match.hand
    const id=face.value,seat=target.value==='1'?1:0
    const variant=kind.value as Kind|''
    start.disabled=true
    status.textContent='Подготовка портрета…'
    try{
      const image=art.heroImages.get(id)??await portrait(id)
      if(request!==token||!panel.open||hand!==match.hand||match.duel)return
      art.heroImages.set(id,image)
      if(draw.replaceHero(seat,id,variant||undefined))panel.close()
      else status.textContent='Выбери другой портрет или заверши текущее превращение.'
    }catch{if(request===token)status.textContent='Портрет не загрузился. Попробуй ещё раз.'}
    finally{if(request===token)start.disabled=false}
  }
  if(location.hash==='#hero-change'){
    box.open=true
    document.getElementById('settings')!.click()
    box.scrollIntoView({block:'center'})
  }
}
