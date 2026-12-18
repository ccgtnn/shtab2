import {unlockImpact} from '../audio.ts'
import {powerSlot} from './hud.ts'
import {description,powerBlock} from './heroPower.ts'
import type {Board} from './layout.ts'
import type {Match} from './match.ts'
import type {targeting} from './targeting.ts'

export function powerControl(g:Match,aim:ReturnType<typeof targeting>,message:(text:string)=>void,update:()=>void,wake:()=>void){
  const button=document.querySelector<HTMLButtonElement>('#heroPower')!
  let slot:ReturnType<typeof powerSlot>
  function start(e?:PointerEvent){
    if(!g.power||g.play.preview||g.motion.pinned)return
    if(aim.aimingPower){aim.clear();return}
    const reason=powerBlock(g)
    if(reason){message(reason);wake();return}
    unlockImpact()
    message('')
    if(g.power.kind==='armor'){
      aim.clear()
      if(g.usePower())update()
    }else aim.aimPower(slot,e)
  }
  button.onpointerdown=e=>{
    if(e.button||!e.isPrimary)return
    e.preventDefault()
    start(e)
  }
  button.onclick=e=>{if(!e.detail)start()}
  function layout(b:Board){
    slot=powerSlot(b,b.sides.find(s=>!s.side)!)
    const size=Math.max(40,slot.r*2)
    Object.assign(button.style,{left:slot.x+'px',top:slot.y+'px',width:size+'px',height:size+'px'})
    button.hidden=!g.power
    if(g.power)button.setAttribute('aria-label',description(g.power))
  }
  function sync(){
    const reason=powerBlock(g)
    const status=aim.aimingPower?'aim':g.powerUsed?'used':reason?'blocked':'ready'
    if(button.dataset.status!==status)button.dataset.status=status
    const title=button.getAttribute('aria-label')+(reason?' · '+reason:' · раз в ход')
    if(button.title!==title)button.title=title
  }
  return {layout,sync}
}
