import {Container,Graphics,Sprite} from 'pixi.js'
import {clamp} from '../animation/death.ts'
import {filament,introMs} from '../animation/thunder.ts'
import type {LightningArt} from './lightningArt.ts'
import type {Circle,Point} from './aim.ts'

export class Electricity extends Container{
  shade=new Graphics()
  readonly ink=this.addChild(new Graphics())
  private pool:Sprite[]=[]
  private used=0
  private art:LightningArt
  constructor(art:LightningArt){
    super()
    this.art=art
    this.shade.zIndex=-5
    this.zIndex=2.2
    this.ink.blendMode='add'
  }
  private sprite(name:keyof LightningArt,p:Point,w:number,h:number,angle:number,alpha:number){
    if(alpha<.005)return
    let s=this.pool[this.used++]
    if(!s){
      s=new Sprite(this.art[name])
      s.anchor.set(.5)
      s.blendMode='add'
      this.pool.push(s)
      this.addChildAt(s,0)
    }
    s.visible=true
    s.texture=this.art[name]
    s.position.set(p.x,p.y)
    s.scale.set(w/s.texture.width,h/s.texture.height)
    s.rotation=angle
    s.alpha=clamp(alpha)
  }
  orb(a:Circle,t:number,strength:number,first:boolean,index:number){
    const squeeze=first?clamp((t*introMs-230)/40):0
    const diameter=a.r*(first?1.18:.66)*(.13+.87*clamp(t*1.18))*(1-.83*squeeze)
    const side=diameter/.46
    this.sprite('orb',a,side,side,index*1.7+t*.65,strength*(.22+.75*t))
    if(!first)return
    const g=this.ink
    for(let i=0;i<8;i++){
      const u=clamp(t*1.23-(i%3)*.09),angle=i*2.4+u*.58
      const radius=a.r*(1-u)*(1.1+.27*(i%4))
      const x=Math.cos(angle),y=Math.sin(angle)
      g.moveTo(a.x+x*radius,a.y+y*radius).lineTo(a.x+x*(radius+5),a.y+y*(radius+5))
        .stroke({width:1.7,color:0xa7ebff,alpha:clamp(strength*Math.sin(u*Math.PI)),cap:'round'})
    }
    g.circle(a.x,a.y,a.r*.09).fill({color:0xffffff,alpha:clamp(squeeze*strength)})
  }
  channel(a:Circle,end:Point,seed:number,index:number,ms:number,u:number,alpha:number,light:number,width=1){
    if(u<=0||alpha<.005)return
    const dx=end.x-a.x,dy=end.y-a.y,len=Math.hypot(dx,dy)
    if(len<1)return
    const angle=Math.atan2(dy,dx),span=Math.min(a.r*2.8,len*.55)
    const mid={x:a.x+dx/2,y:a.y+dy/2}
    this.sprite('streak',mid,len,span,angle,light)
    const g=this.ink
    const node=(i:number,extra=0)=>{
      const k=(filament(seed,index,ms,i)*.18+extra)*span/len
      return {x:a.x+dx*i/12-dy*k,y:a.y+dy*i/12+dx*k}
    }
    let prev:Point=a
    g.moveTo(a.x,a.y)
    for(let i=1;i<=12;i++){
      const p=node(i),f=clamp(u*12-i+1)
      g.lineTo(prev.x+(p.x-prev.x)*f,prev.y+(p.y-prev.y)*f)
      if(f<1)break
      prev=p
    }
    for(const i of [3,6,8]){
      if(u*12<i+2)continue
      const side=(i+index)%2?1:-1
      const root=node(i),fork=node(i+1,side*.22),tip=node(i+2,side*.34)
      g.moveTo(root.x,root.y).lineTo(fork.x,fork.y).lineTo(tip.x,tip.y)
    }
    g.stroke({width:width*(light>.4?1.9:1),color:light>.4?0xffffff:0x91dfff,alpha:clamp(alpha),join:'round'})
  }
  contact(b:Circle,end:Point,size:number,angle:number,alpha:number,glow:number){
    this.sprite('flash',end,size,size,angle,alpha)
    this.ink.circle(b.x,b.y,b.r).fill({color:0x6cbfff,alpha:clamp(glow)})
  }
  ring(b:Circle,t:number,power:number,count:number,seed:number,reach=1.35){
    const fade=power*(1-t)**2,side=3*b.r*(.65+reach*(1-(1-t)**3))
    this.sprite('ring',b,side,side,.16*t,.72*fade)
    for(let i=0;i<count;i++){
      const phi=i*2.4+seed,dist=b.r*(.6+(1-(1-t)**2)*(1+i%3*.54))
      this.ink.circle(b.x+Math.cos(phi)*dist,b.y+Math.sin(phi)*dist+b.r*t*t*.6,1+i%3*.5)
        .fill({color:0xbcedff,alpha:clamp(fade)})
    }
  }
  protected begin(active:boolean){
    if(!active&&!this.visible)return false
    this.visible=active
    this.shade.clear()
    this.ink.clear()
    for(let i=0;i<this.used;i++)this.pool[i].visible=false
    this.used=0
    return active
  }
  override destroy(){
    this.shade.destroy()
    this.pool.length=0
    super.destroy({children:true})
  }
}
