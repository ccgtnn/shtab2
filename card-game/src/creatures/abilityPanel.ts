import type {Cue} from '../animation/abilityCue.ts'
import type {Settings} from './settings.ts'
import type {Section} from './sections.ts'

const titles={placement:'эффект',poison:'яд',rattle:'хрип',rebirth:'перерождение'}
type Kind=keyof typeof titles
export type AbilityCue=Cue & {kind:Kind}

export function abilityPanel(play:(kind:Kind,loop:boolean)=>void,stop:()=>void){
  const bar=document.querySelector<HTMLElement>('#abilityDemo')!
  const button=bar.querySelector('button')!
  const loop=bar.querySelector('input')!
  const toggle=bar.querySelector<HTMLButtonElement>('#toggleStates')!
  const tabs=document.querySelector<HTMLElement>('#fxTabs')!
  function expand(open:boolean){
    tabs.hidden=!open
    toggle.setAttribute('aria-expanded',String(open))
  }
  toggle.onclick=()=>expand(tabs.hidden)
  let kind:Kind|undefined
  button.onclick=()=>{if(kind)play(kind,loop.checked)}
  loop.onchange=()=>loop.checked?button.click():stop()
  return (page:Section,s:Settings,bulk:boolean,compare:boolean)=>{
    const next=Object.hasOwn(titles,page)?page as Kind:undefined
    if(next!==kind)loop.checked=false
    kind=next
    bar.hidden=!kind
    const compact=(kind==='placement'||kind==='poison')&&compare
    if(compact)expand(!toggle.hidden&&toggle.getAttribute('aria-expanded')==='true')
    toggle.hidden=!compact
    if(!kind)return false
    const enabled=kind==='placement'||s[kind]
    button.disabled=loop.disabled=bulk||!enabled||s.silence!=='off'
    const title=titles[kind]
    button.textContent=bulk?'Выбери отряд':!enabled?'Включи '+title:s.silence!=='off'?'Безмолвие':kind==='poison'?'Атака ядом':'Показать '+title
    if(button.disabled)loop.checked=false
    return loop.checked
  }
}
