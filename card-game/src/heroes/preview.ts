import {holdGesture} from './touch.ts'
import {cardSurface,colors,drawCard,ornament,type Textures} from '../workshop/render.ts'
import {previewCard} from './cards.ts'
import {pick,type Marker} from './markers.ts'
import type {Settings} from './settings.ts'
import {sphere} from './spheres.ts'

export type Resources={textures:Textures,images:Map<string,HTMLImageElement>}
type Rect={left:number,top:number,width:number,height:number}

export function placement(w:number,h:number,hero:Rect,x:number,y:number){
  // Shrink on phones if a readable card still fits entirely above or below the touch.
  const free=Math.max(x-32,w-x-32,(y-32)*348/528,(h-y-32)*348/528)
  const width=Math.min(348,w-16,(h-16)*348/528,Math.max(184,free))
  const height=width*528/348
  const clamp=(v:number,max:number)=>Math.max(8,Math.min(v,max-8))
  const candidates=[
    [hero.left-width, y-height/2],[hero.left+hero.width,y-height/2],
    [x-width/2,hero.top-height],[x-width/2,hero.top+hero.height],
    [8,8],[w-width,8],[8,h-height],[w-width,h-height],
  ]
  const overlap=(a:number,b:number,c:number,d:number)=>Math.max(0,Math.min(b,d)-Math.max(a,c))
  return candidates.map(([u,v])=>{
    const left=clamp(u,w-width),top=clamp(v,h-height)
    const heroArea=overlap(left,left+width,hero.left,hero.left+hero.width)*
      overlap(top,top+height,hero.top,hero.top+hero.height)
    const finger=overlap(left,left+width,x-24,x+24)*overlap(top,top+height,y-24,y+24)
    return {left,top,width,score:heroArea+100*finger}
  }).sort((a,b)=>a.score-b.score)[0]
}

function paint(id:string,s:Settings,{textures,images}:Resources){
  const card=previewCard(id,s)
  if(!card)return
  const color=colors[card.faction]
  const c=cardSurface(false)
  const art=card.hidden?sphere(s.sphere,card.faction):images.get(card.art)!
  const face={kind:'spell' as const,legend:!card.hidden&&card.kind==='quest',color,
    title:card.title,description:card.description,cost:card.hidden?0:card.cost,attack:0,health:0}
  drawCard(c,face,art,textures,ornament(textures.spell,color))
  if(card.hidden){
    // Replace the entire mana gem with the public seal.
    c.fillStyle='#07161c'
    c.beginPath()
    c.arc(19,17,41,0,Math.PI*2)
    c.fill()
    c.drawImage(art,-23,-25,84,84)
  }
  c.canvas.setAttribute('aria-label',card.title+' — '+card.description)
  return c.canvas
}

export function cardViewer(stage:HTMLElement,current:()=>Settings){
  const overlay=document.createElement('div')
  overlay.id='card-preview'
  document.body.append(overlay)
  const targets=new Map<HTMLCanvasElement,Marker[]>()
  let assets:Resources
  let timer:number|undefined
  let pointer:number|undefined
  let gesture:ReturnType<typeof holdGesture>|undefined
  let shown:string|undefined
  let pending:ReturnType<typeof locate>

  function hide(){
    shown=undefined
    overlay.replaceChildren()
  }
  function close(){
    window.clearTimeout(timer)
    pending=undefined
    pointer=undefined
    gesture=undefined
    hide()
  }
  function locate(e:PointerEvent|Touch){
    const canvas=e.target
    if(!(canvas instanceof HTMLCanvasElement))return
    const box=canvas.getBoundingClientRect()
    const unit=448/box.width
    const id=pick(targets.get(canvas)??[],(e.clientX-box.left)*unit-224,
      (e.clientY-box.top)*unit-224,'pointerType' in e?0:7*unit)
    if(id)return {id,box,canvas,x:e.clientX,y:e.clientY}
  }
  function show(hit:ReturnType<typeof locate>){
    if(!hit)return hide()
    if(shown===hit.id)return
    const canvas=paint(hit.id,current(),assets)
    if(!canvas)return hide()
    const {width,left,top}=placement(innerWidth,innerHeight,hit.box,hit.x,hit.y)
    Object.assign(overlay.style,{width:width+'px',left:left+'px',top:top+'px'})
    overlay.replaceChildren(canvas)
    shown=hit.id
  }
  stage.onpointermove=e=>{
    if(e.pointerType==='mouse'&&pointer===undefined)show(locate(e))
  }
  stage.onpointerleave=e=>{if(e.pointerType==='mouse')hide()}
  stage.addEventListener('touchstart',e=>{
    close()
    if(e.touches.length!==1)return
    const touch=e.touches[0]
    pending=locate(touch)
    if(!pending)return
    pointer=touch.identifier
    gesture=holdGesture(touch.clientX,touch.clientY)
    timer=window.setTimeout(()=>{if(gesture?.hold())show(pending)},180)
  },{passive:true})
  stage.addEventListener('touchmove',e=>{
    const touch=e.touches[0]
    if(!gesture||touch.identifier!==pointer)return
    const phase=gesture.move(touch.clientX,touch.clientY)
    if(phase==='scroll')return close()
    if(phase==='inspect'){
      if(!e.cancelable)return close()
      e.preventDefault()
      show(locate(touch))
    }
  },{passive:false})
  stage.addEventListener('touchend',close)
  stage.addEventListener('touchcancel',close)
  stage.onscroll=close
  window.addEventListener('blur',close)
  return {
    reset(resources:Resources){close();targets.clear();assets=resources},
    register(canvas:HTMLCanvasElement,list:Marker[]){
      targets.set(canvas,list)
    },
  }
}
