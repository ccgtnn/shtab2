import type {Cue} from '../animation/abilityCue.ts'
import type {Settings} from './settings.ts'
import type {Section} from './sections.ts'

const titles={lifesteal:'похищение жизни',windfury:'неистовство ветра',placement:'эффект',poison:'яд',rattle:'хрип',rebirth:'перерождение'}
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
  let scope:string|undefined
  let restore=false
  function restoreButton(active:boolean){
    restore=active
    button.textContent=active?'Вернуть':'Атака ядом'
  }
  function start(){
    if(!kind||button.disabled)return
    if(kind==='poison')restoreButton(!loop.checked)
    play(kind,loop.checked)
  }
  function cancel(){
    if(kind==='poison')restoreButton(false)
    stop()
  }
  button.onclick=()=>restore?cancel():start()
  loop.onchange=()=>loop.checked?start():cancel()
  return (page:Section,s:Settings,bulk:boolean,compare:boolean,owner:string)=>{
    const next=Object.hasOwn(titles,page)?page as Kind:undefined
    if(next!==kind||owner!==scope)loop.checked=false
    scope=owner
    restore=false
    kind=next
    bar.hidden=!kind
    const compact=(kind==='placement'||kind==='poison'||kind==='windfury'||kind==='lifesteal')&&compare
    if(compact)expand(!toggle.hidden&&toggle.getAttribute('aria-expanded')==='true')
    toggle.hidden=!compact
    if(!kind)return false
    const enabled=kind==='placement'||s[kind]
    const blocked=kind==='windfury'&&(s.freeze||s.state==='spent'||s.state==='tired')
    button.disabled=loop.disabled=blocked||bulk||!enabled||s.silence!=='off'
    const title=titles[kind]
    button.textContent=bulk?'Выбери отряд':!enabled?'Включи '+title:s.silence!=='off'?'Безмолвие':blocked?'Атака недоступна':kind==='lifesteal'?'Лечение героя':kind==='windfury'?'Демо · 2 → 1 → 0 → 2':kind==='poison'?'Атака ядом':'Показать '+title
    if(button.disabled)loop.checked=false
    return loop.checked
  }
}
