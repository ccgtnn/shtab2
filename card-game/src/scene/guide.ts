import { ContourLayer } from './contour.ts'
import { cycle, palettes } from '../animation/energy.ts'
import { energy } from './energy.ts'
import { Graphics } from 'pixi.js'
import { Bend, approach, frontNormal, arrow, attachment, directionAt, rim, offset, type Aim, type Circle, type Path, type Settings } from './aim.ts'

const ink=0x381321, ivory=0xfff5cf
function beam(g:Graphics,path:Path,width:number,color:number,alpha=1){
  g.moveTo(path.start.x,path.start.y)
  for(let i=1;i<=24;i++){
    const p=path.at(path.shaft*i/24)
    g.lineTo(p.x,p.y)
  }
  g.stroke({width,color,alpha,cap:'round',join:'round'})
}

function ribbon(g:Graphics,path:Path,width:number,color:number,highlight:number){
  const edge=(side:number)=>Array.from({length:25},(_,i)=>{
    const t=i/24
    return offset(path.at(t*path.shaft),0,side*width*(.28+.53*t))
  })
  const top=edge(-1)
  g.poly([...top,...edge(1).reverse()]).fill(color).stroke({color:ink,width:2.6,join:'round'})
  g.poly([...edge(-.63),...edge(-.16).reverse()]).fill({color:highlight,alpha:.83})
}

function chevrons(g:Graphics,path:Path,width:number,color:number,phase:number,glow:number,highlight:number){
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

function paint(g:Graphics,front:Graphics,p:Path,s:Settings,active:boolean,phase:number){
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

// The head can cross a neighbouring badge in the staggered row. Fade it
// locally near the printed digits, leaving the shaft behind all portraits.
function badgeOpacity(p:Path,slots:Circle[]){
  const center=offset(p.axis,-p.head*.58,0)
  let opacity=1
  for(const {x,y,r} of slots){
    const dx=Math.abs(center.x-x)-98*r/160
    const dy=center.y-y-95*r/160
    const gap=Math.hypot(dx,dy)-r*.25-p.head*.6
    opacity=Math.min(opacity,.38+.62*Math.max(0,gap/10))
  }
  return opacity
}

export class Guide {
  contour=new ContourLayer()
  rings=new Graphics()
  shaft=new Graphics()
  head=new Graphics()
  private bend=new Bend()
  private opacity=1
  private dirty=false
  private phase=0
  private visible=false
  private moving=false
  private shape?:Path|null
  private normal?:Aim['direction']
  private last?:{id:number,direction?:Aim['direction'],start:Circle,end:Circle|Aim['cursor'],width:number,height:number,chosen:number,locked:boolean,settings:Settings}
  private pulseTime=0

  snapshot(from:number,to:number){
    const last=this.last
    if(!last?.locked||last.chosen!==from||last.id!==to||!this.shape)return
    return this.shape.cubic??('straight' as const)
  }
  reset(){
    this.contour.reset()
    this.bend.reset()
    this.dirty=false
    this.rings.clear()
    this.shaft.clear()
    this.head.clear()
    this.phase=this.pulseTime=this.head.alpha=this.shaft.alpha=0
    this.last=undefined
    this.normal=undefined
    this.shape=undefined
    this.visible=this.moving=false
  }
  get animating(){
    return this.contour.animating || this.bend.moving || this.moving || this.shaft.alpha!==(this.visible?1:0)
  }
  advance(dt:number,s:Settings){
    this.contour.advance(dt)
    this.dirty=this.bend.moving
    this.bend.advance(dt,s.elasticity)
    this.pulseTime+=dt/1000
    this.phase+=dt*s.speed/1000
    const delta=this.visible?dt/75:-dt/100
    this.shaft.alpha=Math.min(1,Math.max(0,this.shaft.alpha+delta))
  }
  // Portraits occupy .2 (resting) and 1 (attacking), contact light starts at 2.
  statsDepth(unit:number,layer:Settings['layer']){
    return layer==='portraits'?1.6+unit*.1:unit+.1
  }
  draw(points:Circle[],chosen:number,aim:Aim|undefined,available:(i:number)=>boolean,
    settings:Settings,fieldWidth:number,fieldHeight=Infinity){
    // Legacy mode keeps the locked head visible and fades it near digits.
    this.shaft.zIndex=settings.layer==='under'?0:1.4
    this.head.zIndex=1.5
    const g=this.rings.clear()
    const id=aim?.id??-1
    const locked=chosen>=0 && id>=0 && available(id)
    const pulse=.5+.5*Math.sin(this.pulseTime*6)
    const path=this.updatePath(points,chosen,aim,settings,fieldWidth,fieldHeight,locked,id)
    this.contour.draw(chosen,points[chosen],path?.start,locked,settings,this.phase)
    if(chosen>=0)points.forEach((slot,i)=>{
      if(i===chosen||!available(i))return
      const {x,y,r}=rim(slot)
      const color=0xff6048
      if(locked&&id===i){
        const radius=r+2+pulse*3
        for(const width of [15,9,5]){
          g.circle(x,y,radius).stroke({width,color,alpha:.11*settings.glow})
        }
        g.circle(x,y,radius).stroke({width:2.6+pulse,color})
        g.circle(x,y,radius+2).stroke({width:1,color:ivory,alpha:.56})
      }else g.circle(x,y,r+2).stroke({width:2,color,alpha:.48})
    })
    return !!path
  }
  private updatePath(points:Circle[],chosen:number,aim:Aim|undefined,settings:Settings,
    fieldWidth:number,fieldHeight:number,locked:boolean,id:number){
    // Layout replaces slot objects on reflow. Reuse the sampled curve between changes.
    const start=points[chosen], end=locked?points[id]:aim?.cursor
    const last=this.last
    const compact=locked && settings.style!=='classic'
    if(!start||!end||last?.chosen!==chosen||last.id!==id||last.locked!==locked||
      last.settings.dynamic!==settings.dynamic||last.settings.style!==settings.style){
      this.normal=undefined
      this.bend.reset()
    }
    const direction=locked?aim?.direction:undefined
    const changed=this.dirty || !last || last.id!==id || last.height!==fieldHeight ||
      last.settings.dynamic!==settings.dynamic || last.settings.elasticity!==settings.elasticity ||
      last.direction!==direction || last.start!==start || last.end!==end || last.width!==fieldWidth ||
      last.locked!==locked || last.settings.style!==settings.style ||
      last.settings.width!==settings.width || last.settings.curve!==settings.curve ||
      last.settings.head!==settings.head || last.settings.glow!==settings.glow
    this.dirty=false
    if(!start||!end){
      this.last=undefined
      this.shape=null
    }else if(changed){
      this.last={id,direction,start,end,chosen,width:fieldWidth,height:fieldHeight,locked,settings:{...settings}}
      const source=rim(start)
      const target=locked?rim(points[id]):undefined
      const normal=target && (direction??directionAt(target,source,aim!.cursor))
      if(compact && target && normal){
        this.normal=frontNormal(source,target,normal,this.normal)
        this.shape=approach(source,target,this.normal,settings,fieldWidth,fieldHeight,this.bend)
      }else{
        const tip=target&&normal?attachment(target,normal):end
        this.shape=arrow(source,tip,settings,fieldWidth,fieldHeight,this.bend)
      }
    }
    const path=this.shape
    const animated=settings.style==='segments'||(settings.style==='energy'&&settings.intensity>0)
    const repaint=last?.settings.palette!==settings.palette || (settings.style==='energy' &&
      (last.settings.intensity!==settings.intensity || last.settings.particles!==settings.particles))
    this.visible=!!path
    this.moving=locked || (!!path && animated)
    if(path){
      if(this.shaft.alpha===0)this.shaft.alpha=.22
      if(changed||animated||repaint){
        if(repaint&&this.last)this.last.settings={...settings}
        this.opacity=locked?badgeOpacity(path,points):1
        const front=this.head.clear()
        paint(this.shaft.clear(),locked?front:this.shaft,path,settings,locked,this.phase)
      }
    }else if(!this.shaft.alpha){
      this.shaft.clear()
      this.head.clear()
    }
    this.head.alpha=this.shaft.alpha*(settings.layer==='under'?this.opacity:1)
    return path
  }
}
