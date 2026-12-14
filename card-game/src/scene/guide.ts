import { Container, Graphics } from 'pixi.js'
import { Bend, approach, sweepAngle, arrow, attachment, directionAt, rim, offset, type Aim, type Circle, type Path, type Settings } from './aim.ts'

const ink=0x381321, ivory=0xfff5cf
function beam(g:Graphics,path:Path,width:number,color:number,alpha=1){
  g.moveTo(path.start.x,path.start.y)
  for(let i=1;i<=24;i++){
    const p=path.at(path.shaft*i/24)
    g.lineTo(p.x,p.y)
  }
  g.stroke({width,color,alpha,cap:'round',join:'round'})
}

function ribbon(g:Graphics,path:Path,width:number,color:number){
  const edge=(side:number)=>Array.from({length:25},(_,i)=>{
    const t=i/24
    return offset(path.at(t*path.shaft),0,side*width*(.28+.53*t))
  })
  const top=edge(-1)
  g.poly([...top,...edge(1).reverse()]).fill(color).stroke({color:ink,width:2.6,join:'round'})
  g.poly([...edge(-.63),...edge(-.16).reverse()]).fill({color:ivory,alpha:.83})
}

function chevrons(g:Graphics,path:Path,width:number,color:number,phase:number,glow:number){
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
    g.poly(polygon).fill({color:ivory,alpha:.9*wave})
  }
}

function energy(g:Graphics,path:Path,width:number,color:number,phase:number,glow:number){
  for(const factor of [4,3,2,1.45])beam(g,path,width*factor,color,.105*glow)
  beam(g,path,width,color,.94)
  beam(g,path,width*.38,0xffffff)
  const count=Math.ceil(path.shaft/16)
  for(let i=0;i<count;i++){
    const t=(i/count+phase*170/path.shaft)%1
    const peak=Math.sin(t*Math.PI)
    const p=offset(path.at(t*path.shaft),0,width*peak*Math.sin(i*13+8*t)*1.48)
    g.circle(p.x,p.y,peak*3.8).fill({color,alpha:.22*glow})
    g.circle(p.x,p.y,peak*(1.2+i%3*.48)).fill(ivory)
  }
}

function paint(g:Graphics,front:Graphics,p:Path,s:Settings,active:boolean,phase:number){
  const {tip,left,right,base,start,axis,head}=p
  const width=Math.min(s.width,p.head*.62)
  const glow=s.glow*(active?1.35:.7)
  const color=s.style==='energy'?(active?0xff3967:0x25ddef):(active?0xff5535:0xffb443)
  if(s.style==='classic'){
    for(const [w,c,a] of [[width+10,color,.14*glow],[width+4,0x3c1421,1],[width,color,1],[2,0xffedb5,1]]){
      g.moveTo(start.x,start.y).lineTo(base.x,base.y).stroke({width:w,color:c,alpha:a,cap:'round'})
    }
    front.poly([tip,left,base,right]).fill(color).stroke({color:0xffe8a6,width:2,join:'round'})
    return
  }
  if(s.style==='arc'){
    beam(g,p,width*2.9,color,.12*glow)
    beam(g,p,width*2.1,color,.18*glow)
    ribbon(g,p,width,color)
  }else if(s.style==='segments')chevrons(g,p,width,color,phase,glow)
  else energy(g,p,width,color,phase,glow)

  const pulse=s.style==='energy'?1+.12*Math.sin(phase*8):1
  const wing=(side:number)=>offset(axis,-head*pulse,side*head*.56*pulse)
  const shoulder=(side:number)=>offset(axis,-head*.56,side*head*.45*pulse)
  const blade=[tip,shoulder(-1),wing(-1),base,wing(1),shoulder(1)]
  front.poly(blade).stroke({width:8*pulse,color,alpha:.18*glow,join:'round'})
  front.poly(blade).fill(color).stroke({color:ink,width:2.3,join:'round'})
  front.poly([offset(axis,-head*.09,0),offset(axis,-head*.77,-head*.32),base])
    .fill({color:ivory,alpha:.9})
  front.poly(blade).stroke({width:1,color:ivory,alpha:.82,join:'round'})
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
  layer=new Container()
  rings=new Graphics()
  shaft=new Graphics()
  private previous=new Graphics()
  private fade=0
  private blend=1
  private sweep?:number
  constructor(){
    this.layer.addChild(this.rings,this.previous,this.shaft)
  }
  head=new Graphics()
  private bend=new Bend()
  private opacity=1
  private dirty=false
  private phase=0
  private visible=false
  private moving=false
  private shape?:Path|null
  private last?:{id:number,direction?:Aim['direction'],start:Circle,end:Circle|Aim['cursor'],width:number,height:number,chosen:number,locked:boolean,settings:Settings}
  private pulseTime=0

  reset(){
    this.bend.reset()
    this.dirty=false
    this.sweep=undefined
    this.previous.clear()
    this.blend=1
    this.rings.clear()
    this.shaft.clear()
    this.head.clear()
    this.phase=this.pulseTime=this.head.alpha=this.fade=this.shaft.alpha=0
    this.last=undefined
    this.shape=undefined
    this.visible=this.moving=false
  }
  get animating(){
    return this.blend<1 || this.bend.moving || this.moving || this.fade!==(this.visible?1:0)
  }
  advance(dt:number,s:Settings){
    if(this.blend<1){
      this.blend=Math.min(1,this.blend+dt/105)
      if(this.blend===1)this.previous.clear()
    }
    this.dirty=this.bend.moving
    this.bend.advance(dt,s.elasticity)
    this.pulseTime+=dt/1000
    this.phase+=dt*s.speed/1000
    const delta=this.visible?dt/75:-dt/100
    this.fade=Math.min(1,Math.max(0,this.fade+delta))
    this.shaft.alpha=this.fade*this.blend
  }
  draw(points:Circle[],chosen:number,aim:Aim|undefined,available:(i:number)=>boolean,
    settings:Settings,fieldWidth:number,fieldHeight=Infinity){
    const g=this.rings.clear()
    const id=aim?.id??-1
    const locked=chosen>=0 && id>=0 && available(id)
    const pulse=.5+.5*Math.sin(this.pulseTime*6)
    if(chosen>=0)points.forEach((slot,i)=>{
      const selected=i===chosen
      if(!selected&&!available(i))return
      const {x,y,r}=rim(slot)
      const focus=locked&&id===i
      const color=selected?0xffdb75:0xff6048
      if(selected||focus){
        const radius=r+2+(focus?pulse*3:0)
        for(const width of [15,9,5]){
          g.circle(x,y,radius).stroke({width,color,alpha:.11*settings.glow})
        }
        g.circle(x,y,radius).stroke({width:focus?2.6+pulse:2.5,color})
        g.circle(x,y,radius+2).stroke({width:1,color:ivory,alpha:.56})
      }else g.circle(x,y,r+2).stroke({width:2,color,alpha:.48})
    })
    // Layout replaces slot objects on reflow. Reuse the sampled curve between changes.
    const start=points[chosen], end=locked?points[id]:aim?.cursor
    const last=this.last
    if(!start||!end||last?.chosen!==chosen||last.settings.dynamic!==settings.dynamic)
      this.bend.reset()
    const wrapping=locked && settings.wrap && settings.style!=='classic'
    // Free aim smooths a Bézier control point, wrapping smooths an angular offset.
    if(wrapping!==(this.sweep!==undefined))this.bend.reset()
    if(!wrapping||last?.id!==id||last.chosen!==chosen){
      this.sweep=undefined
      if(this.blend<1){this.previous.clear();this.blend=1}
    }
    const direction=locked?aim?.direction:undefined
    const changed=this.dirty || !last || last.height!==fieldHeight || last.id!==id ||
      last.settings.wrap!==settings.wrap || last.settings.clearance!==settings.clearance ||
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
      if(wrapping && target && normal){
        const sweep=sweepAngle(source,target,normal,this.sweep,fieldWidth,fieldHeight)
        if(this.sweep!==undefined && Math.abs(sweep-this.sweep)>Math.PI && this.shape){
          // Cross-fade between exterior routes instead of morphing through the portrait.
          paint(this.previous.clear(),this.head,this.shape,settings,true,this.phase)
          this.blend=0
        }
        this.sweep=sweep
        this.shape=approach(source,target,normal,sweep,settings,fieldWidth,fieldHeight,this.bend)
      }else{
        const tip=target&&normal?attachment(target,normal):end
        this.shape=arrow(source,tip,settings,fieldWidth,fieldHeight,this.bend)
      }
    }
    const path=this.shape
    const animated=settings.style==='segments'||settings.style==='energy'
    this.visible=!!path
    this.moving=locked || (!!path && animated)
    if(path){
      if(this.fade===0)this.fade=.22
      if(changed||animated){
        this.opacity=locked?badgeOpacity(path,points):1
        const front=this.head.clear()
        paint(this.shaft.clear(),locked?front:this.shaft,path,settings,locked,this.phase)
      }
    }else if(!this.fade){
      this.shaft.clear()
      this.head.clear()
    }
    this.previous.alpha=1-this.blend
    this.shaft.alpha=this.fade*this.blend
    this.head.alpha=this.fade*this.opacity
    return !!path
  }
}
