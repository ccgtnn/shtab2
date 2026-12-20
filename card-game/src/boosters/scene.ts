import {currents,flight,flightTime} from './flight.ts'
import {gems} from '../shared/cardSymbols.ts'
import {back,glow} from '../shared/cardBack.ts'
import type {Back} from '../shared/deckLook.ts'
import {rarities,type Rarity} from '../domain/factions.ts'
import {clamp,ease,layout,type Pack} from './pack.ts'

function size(layer:HTMLCanvasElement,w:number,h:number){
  const ratio=Math.min(devicePixelRatio,2)
  layer.width=w*ratio;layer.height=h*ratio
  const c=layer.getContext('2d')!
  c.scale(ratio,ratio)
  return c
}
export function sky(layer:HTMLCanvasElement){
  const w=layer.clientWidth,h=layer.clientHeight,c=size(layer,w,h)
  let seed=71
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  c.globalCompositeOperation='lighter'
  for(let i=0;i<520;i++){
    const x=rand()*w,y=h*(.76-.5*x/w+(rand()+rand()-1)*.36)
    glow(c,x,y,rand()*w*.13+20,i%3?'#2f91c707':'#af65ed0a')
  }
  for(let i=0;i<w*h/450;i++){
    const x=rand()*w,y=rand()*h,r=rand()**5*1.25+.3
    c.fillStyle=i%5?'#ccecff':'#ffd397'
    c.globalAlpha=.15+rand()*.7;c.fillRect(x,y,r,r)
    if(r>1.45)glow(c,x,y,7,'#82e7ffbb')
  }
}
function burst(c:CanvasRenderingContext2D,x:number,y:number,r:number,p:number,color:string){
  if(p<=0||p>=1)return
  c.save()
  c.translate(x,y)
  c.globalCompositeOperation='lighter'
  c.globalAlpha=(1-p)**2
  glow(c,0,0,r*.78,color)
  c.strokeStyle=color;c.lineWidth=2
  c.beginPath();c.arc(0,0,r*.74*(1-(1-p)**3),0,2*Math.PI);c.stroke()
  for(let i=1;i<=86;i++){
    const a=i*2.4,v=r*(.4+.75*Math.sin(i*72)**2),d=v*(p*1.8-p*p)
    const dx=Math.cos(a),dy=Math.sin(a),fall=p*p*r*.28
    c.lineWidth=i%3?1:2.5
    c.strokeStyle=i%4?color:'#fff7df'
    c.beginPath();c.moveTo(dx*d,dy*d+fall)
    const tail=d-v*.11*(1-p)
    c.lineTo(dx*tail,dy*tail+fall);c.stroke()
  }
  c.restore()
}

export function tile(front:HTMLCanvasElement,style:Back,rarity:Rarity){
  const button=document.createElement('button')
  button.className='slot '+rarity
  const reverse=document.createElement('canvas')
  reverse.width=420;reverse.height=600
  const c=reverse.getContext('2d')!
  c.translate(210,300);back(c,420,600,style)
  reverse.className='reverse';front.className='front'
  const label=document.createElement('span')
  label.textContent=rarities[rarity]
  const sleeve=document.createElement('div')
  sleeve.className='sleeve'
  sleeve.append(reverse)
  button.append(sleeve,front,label)
  button.hidden=true
  return button
}

export function scene(){
  const el=(id:string)=>document.getElementById(id)!
  const stage=el('stage'),fx=el('fx') as HTMLCanvasElement
  const box=el('case'),orbit=el('orbit'),streams=currents()
  const halo=el('halo')
  const seal=el('seal'),left=el('left'),right=el('right')
  let w=0,h=0,c:CanvasRenderingContext2D,spots:ReturnType<typeof layout>
  function resize(){
    sky(el('sky') as HTMLCanvasElement)
    w=stage.clientWidth;h=stage.clientHeight
    c=size(fx,w,h)
    spots=layout(w,h)
  }
  resize()
  function paint(pack:Pack|undefined,buttons:HTMLButtonElement[]){
    c.clearRect(0,0,w,h)
    const t=pack?.elapsed??0,split=ease((t-490)/620),turn=ease(t/480)
    box.hidden=t>=1140
    box.style.opacity=String(1-ease((t-760)/370))
    seal.setAttribute('transform','rotate('+turn*90+') scale('+(1+.12*turn-ease((t-430)/285)*1.12)+')')
    for(const [node,dir] of [[left,-1],[right,1]] as const){
      node.setAttribute('transform','translate('+dir*split*390+' 0) rotate('+dir*split*24+')')
    }
    orbit.style.opacity=String(1-.8*split)
    halo.hidden=true
    if(!pack)return
    streams(c,w,h,spots,t)
    vent(c,w/2,h/2,Math.min(w,h)*.8,t)
    if(t>450&&t<1160){
      const flash=1-ease((t-490)/670)
      glow(c,w/2,h/2,Math.min(w,h)*.24*flash,'#81fcff')
    }
    buttons.forEach((b,i)=>{
      const spot=spots[i],fly=clamp(flightTime(t,i))
      b.hidden=fly===0
      if(!fly)return
      const age=t-pack.starts[i],legend=pack.cards[i].rarity==='legendary'
      const hero=legend?ease(age/480)*(1-ease((age-1370)/620)):0
      const flip=legend?ease((age-390)/680):ease(age/640)
      const pose=flight(spot,i,h,fly)
      const lift=legend?0:Math.sin(Math.PI*flip)
      const x=pose.x*(1-hero),y=pose.y*(1-hero)-spot.w*.065*lift
      const scale=pose.scale*(1+.1*lift+hero*(Math.min(w*.65,h*.53)/spot.w-1))
      if(hero>0){
        halo.hidden=false
        halo.style.opacity=String(hero)
        halo.style.setProperty('--ray',age*.025+'deg')
      }
      const angle=flip*180+pose.yaw
      b.classList.toggle('covered',pack.ready&&pack.starts[i]===Infinity)
      b.style.width=spot.w+'px';b.style.height=spot.h+'px'
      b.style.zIndex=hero>0?'16':String(6-i)
      b.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) rotateZ('+pose.bank+'deg) scale('+scale+') rotateY('+angle+'deg)'
      b.disabled=!pack.ready||pack.spotlight||age>=0&&age<pack.duration(i)
      const ink=gems[pack.cards[i].rarity!].color
      burst(c,x+w/2,y+h/2,legend?Math.min(w,h)*.65:spot.w*.96,(age-(legend?730:320))/(legend?1220:670),ink)
    })
  }
  return {paint,resize}
}

// Light travels along the seam, then breaks into two fans of hot fragments.
function vent(c:CanvasRenderingContext2D,x:number,y:number,r:number,t:number){
  if(t<=0||t>1190)return
  const pressure=ease(t/420)*(1-ease((t-490)/290))
  c.save()
  c.translate(x,y)
  c.globalCompositeOperation='lighter'
  if(pressure){
    c.globalAlpha=pressure
    const span=r*.46*pressure
    glow(c,0,0,r*.17,'#82eaff')
    for(const side of [-1,1]){
      const dy=side*span
      glow(c,0,dy,r*.075,'#63faff')
      c.fillStyle='#d4fcff'
      c.fillRect(-1,0,2,dy)
      c.fillRect(-r*.08,dy,r*.16,1)
    }
  }
  for(let i=0;i<44;i++){
    const p=(t-480-(i%8)*18)/580
    if(p<=0||p>=1)continue
    const vx=(i%2?1:-1)*r*(.32+.44*Math.sin(i*39)**2)
    const vy=r*.34*Math.cos(i*3.67)
    const px=vx*p,py=vy*(p+.28)+r*.23*p*p
    c.globalAlpha=(1-p)**2
    c.strokeStyle=i%3?'#ffa94c':'#ffe394'
    c.lineWidth=1+i%3
    c.beginPath()
    c.moveTo(px,py)
    c.lineTo(px-vx*.065,py-(vy+r*.46*p)*.065)
    c.stroke()
  }
  c.restore()
}
