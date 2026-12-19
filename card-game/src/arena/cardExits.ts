import {exitMs,type Origin} from '../animation/cardExit.ts'
import type {CardExit} from '../domain/cardExit.ts'
import type {Back,DeckLook} from '../shared/deckLook.ts'
import {drawExit} from '../scene/cardExit.ts'
import type {Art} from './assets.ts'
import type {Board} from './layout.ts'
import type {Match} from './match.ts'
import {secretStep} from './secrets.ts'

type Exit={layer?:CanvasRenderingContext2D,from:Origin,age:number,duration:number,mode:CardExit,image?:HTMLCanvasElement,cover?:Back}

// Capture just the accepted instance, before hand layout recycles the DOM canvases.
export function cardExits(match:Match,art:Art,looks:readonly DeckLook[]){
  const live:Exit[]=[]
  match.motion.onConsume=(item,pose)=>{
    const card=item.card
    if(card.kind==='creature')return // Its carry already owns the rectangular layer.
    const secret=!!secretStep(card)
    const mode=secret?'fade':card.profile?.cardExit??(card.kind==='weapon'?'fold':'embers')
    if(mode==='off')return
    const seat=match.duel?.active.seat
    const from={...pose,width:pose.width*1.07,height:pose.height*1.12}
    const timing=secret?undefined:card.profile?.motion
    live.push({from,mode,age:-(timing?.holdMs??0),duration:timing?.leaveMs??exitMs,image:secret?undefined:art.handSurface(item).source.mini,
      cover:seat===undefined?undefined:looks[seat]?.back})
  }
  // A small local canvas stays above the DOM hand while the other cards close the gap.
  function overlay(f:Origin){
    const canvas=document.createElement('canvas')
    const w=Math.ceil(f.width*3),h=Math.ceil(f.height*3)
    const dpr=Math.min(2,devicePixelRatio)
    canvas.width=Math.ceil(w*dpr);canvas.height=Math.ceil(h*dpr)
    canvas.setAttribute('aria-hidden','true')
    Object.assign(canvas.style,{pointerEvents:'none',zIndex:'3',width:w+'px',height:h+'px',
      left:(f.x-w/2)+'px',top:(f.y-h/2)+'px'})
    const ctx=canvas.getContext('2d')!
    ctx.scale(dpr,dpr)
    ctx.translate(w/2,h/2)
    document.getElementById('handLayer')!.after(canvas)
    return ctx
  }
  function paint(b:Board,dt:number){
    for(let i=live.length-1;i>=0;i--){
      const e=live[i],f=e.from
      e.age+=dt
      if(e.age>=e.duration){e.layer?.canvas.remove();live.splice(i,1);continue}
      const c=e.layer??=overlay(f)
      c.clearRect(-2*f.width,-2*f.height,4*f.width,4*f.height)
      const dx=(b.w*.5-f.x)*.09
      const to={x:Math.max(-f.width*.6,Math.min(f.width*.6,dx)),y:(b.activeTop?1:-1)*f.height*.76}
      drawExit(c,e.mode,{...f,x:0,y:0},to,Math.max(0,e.age)/e.duration,e.image,e.cover)
    }
    return live.length>0
  }
  function clear(){
    for(const e of live)e.layer?.canvas.remove()
    live.length=0
  }
  return {paint,clear,get active(){return live.length>0}}
}
