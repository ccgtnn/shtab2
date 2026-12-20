import {heroSlot} from './heroHud.ts'
import {heroPower,powerCost,powerTargets} from './heroPower.ts'
import type {Board} from './layout.ts'
import type {Match} from './match.ts'

export function powerInput(g:Match,stage:HTMLElement,update:()=>void){
  const button=document.createElement('button')
  button.id='heroPower'
  const layer=document.createElement('div')
  layer.id='powerAim'
  layer.hidden=true
  stage.append(button,layer)
  function close(){layer.hidden=true;layer.replaceChildren()}
  layer.onclick=close
  window.addEventListener('keydown',e=>{if(e.key==='Escape')close()})
  function place(el:HTMLElement,{x,y,r}:{x:number,y:number,r:number}){
    Object.assign(el.style,{left:x+'px',top:y+'px',width:2*r+'px',height:2*r+'px'})
  }
  function use(id:number){
    close()
    if(g.usePower(id))update()
  }
  button.onclick=()=>{
    const power=heroPower(g.duel!.active.faction)
    if(!power)return
    const ids=powerTargets(g)
    if(!ids.length)return
    if(power.kind==='armor'||power.kind==='summon'){use(-1);return}
    const cancel=document.createElement('button')
    cancel.textContent=power.description+'　×'
    cancel.className='powerCancel'
    cancel.onclick=close
    layer.replaceChildren(cancel)
    layer.dataset.kind=power.kind
    for(const id of ids){
      const target=document.createElement('button')
      target.className='powerTarget'
      const a=g.arena
      target.setAttribute('aria-label',id===a.ownHero?'Свой герой':id===a.enemyHero?'Герой соперника':
        (a.friendly(id)?'Союзник · ':'Враг · ')+(a.card(id)?.name??'Существо'))
      place(target,g.field.points[id])
      target.onclick=()=>use(id)
      layer.append(target)
    }
    layer.hidden=false
    cancel.focus()
  }
  return (b:Board,automated:boolean)=>{
    close()
    const player=g.duel!.active
    const power=heroPower(player.faction)
    button.hidden=automated||!power||g.arena.closed
    if(button.hidden||!power)return
    const p=heroSlot(b,b.sides[1],'power')
    place(button,{...p,r:Math.max(p.r,20)})
    const full=power.kind==='summon'&&!g.arena.room(0)
    button.disabled=player.powerUsed||player.hand.mana<powerCost||full
    button.title=power.name+' · '+powerCost+' маны · '+(player.powerUsed?'Уже использовано':full?'Ряд заполнен':power.description)
    button.setAttribute('aria-label',button.title)
  }
}
