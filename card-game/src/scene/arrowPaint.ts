import {cycle,palettes} from '../animation/energy.ts'
import {energy} from './energy.ts'
import {offset,type Path,type Point,type Settings} from './aim.ts'

// Shared drawing commands for the lab's Pixi graphics and the arena's Canvas.
type Color={color:number,alpha?:number}
export interface ArrowPen {
  moveTo(x:number,y:number):this
  lineTo(x:number,y:number):this
  poly(points:Point[],close?:boolean):this
  circle(x:number,y:number,r:number):this
  fill(style:number|Color):this
  stroke(style:Color & {width:number,cap?:'round',join?:'round'}):this
}

const ink=0x381321
function beam(g:ArrowPen,path:Path,width:number,color:number,alpha=1){
  g.moveTo(path.start.x,path.start.y)
  for(let i=1;i<=24;i++){
    const p=path.at(path.shaft*i/24)
    g.lineTo(p.x,p.y)
  }
  g.stroke({width,color,alpha,cap:'round',join:'round'})
}

function ribbon(g:ArrowPen,path:Path,width:number,color:number,highlight:number){
  const edge=(side:number)=>Array.from({length:25},(_,i)=>{
    const t=i/24
    return offset(path.at(t*path.shaft),0,side*width*(.28+.53*t))
  })
  const top=edge(-1)
  g.poly([...top,...edge(1).reverse()]).fill(color).stroke({color:ink,width:2.6,join:'round'})
  g.poly([...edge(-.63),...edge(-.16).reverse()]).fill({color:highlight,alpha:.83})
}

function chevrons(g:ArrowPen,path:Path,width:number,color:number,phase:number,glow:number,highlight:number){
  const step=path.shaft/path.count
  const size=Math.min(step*.68,width*1.8)
  for(let i=0;i<path.count;i++){
    const p=path.at(step*(i+.5))
    const wave=(.5+.5*Math.cos(2*Math.PI*(i/6-phase)))**4
    const polygon=[offset(p,size*.5,0),offset(p,-size*.12,size*.66),
      offset(p,-size*.5,size*.66),offset(p,0,0),
      offset(p,-size*.5,-size*.66),offset(p,-size*.12,-size*.66)]
    g.poly(polygon).stroke({width:6,color,alpha:(.1+.22*wave)*glow,join:'round'})
    g.poly(polygon).fill(color).stroke({width:1.5,color:ink,join:'round'})
    g.poly(polygon).fill({color:highlight,alpha:.9*wave})
  }
}

export function paint(g:ArrowPen,front:ArrowPen,p:Path,s:Settings,active:boolean,phase:number){
  const {tip,left,right,base,start,axis,head}=p
  const width=Math.min(s.width,p.head*.62)
  const glow=s.glow*(active?1.35:.7)
  const palette=palettes[s.palette]
  const color=active?palette.tip:palette.inner
  const highlight=palette.core
  if(s.style==='classic'){
    for(const [w,c,a] of [[width+10,color,.14*glow],[width+4,0x3c1421,1],[width,color,1],[2,highlight,1]]){
      g.moveTo(start.x,start.y).lineTo(base.x,base.y).stroke({width:w,color:c,alpha:a,cap:'round'})
    }
    front.poly([tip,left,base,right]).fill(color).stroke({color:ink,width:3,join:'round'})
    front.poly([tip,left,base,right]).stroke({color:highlight,width:1,join:'round'})
    return
  }
  if(s.style==='arc'){
    beam(g,p,width*2.9,color,.12*glow)
    beam(g,p,width*2.1,color,.18*glow)
    ribbon(g,p,width,color,highlight)
  }else if(s.style==='segments')chevrons(g,p,width,color,phase,glow,highlight)
  else energy(g,p,s,width,phase,active)

  // The head peaks when a crest arrives. Keep the approved 1.12 wing envelope.
  const power=s.style==='energy'?s.intensity/100:0
  const wave=power?Math.cos(cycle(phase)*2*Math.PI):0
  const pulse=1+wave*(active ? .12:.05)*Math.min(power,1)
  const wing=(side:number)=>offset(axis,-head*pulse,side*head*.56*pulse)
  const shoulder=(side:number)=>offset(axis,-head*.56,side*head*.45*pulse)
  const blade=[tip,shoulder(-1),wing(-1),base,wing(1),shoulder(1)]
  if(power && glow){
    const halo=power*glow*(active ? .13+.06*wave:.07)
    front.poly(blade).stroke({width:head*.54,color:palette.halo,alpha:halo*.55,join:'round'})
    front.poly(blade).stroke({width:head*.27,color:palette.inner,alpha:halo,join:'round'})
  }
  front.poly(blade).stroke({width:8*pulse,color,alpha:.18*glow*(s.style==='energy'?power:1),join:'round'})
  front.poly(blade).fill(palette.tip).stroke({color:ink,width:2.3,join:'round'})
  front.poly([offset(axis,-head*.09,0),offset(axis,-head*.77,-head*.32),base])
    .fill({color:highlight,alpha:.9})
  front.poly(blade).stroke({width:1,color:highlight,alpha:.82,join:'round'})
}
