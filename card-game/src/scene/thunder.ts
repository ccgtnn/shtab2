import {Container,Graphics,Sprite} from 'pixi.js'
import {clamp} from '../animation/death.ts'
import {filament,introMs,peak,reveal,type Echo} from '../animation/thunder.ts'
import type {Timeline} from '../animation/timeline.ts'
import type {Arena} from '../animation/arena.ts'
import type {LightningArt} from './lightningArt.ts'
import type {Circle,Point} from './aim.ts'

export class ThunderLayer extends Container{
  shade=new Graphics()
  private ink=this.addChild(new Graphics())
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
  private orb(a:Circle,t:number,strength:number,first:boolean,index:number){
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
  private channel(a:Circle,end:Point,seed:number,index:number,ms:number,u:number,alpha:number,light:number){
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
    g.stroke({width:light>.4?1.9:1,color:light>.4?0xffffff:0x91dfff,alpha:clamp(alpha),join:'round'})
  }
  private echo(e:Echo,arena:Arena,units:Sprite[],w:number,h:number,level:number){
    const {age,index,seed}=e,power=e.power*level
    const sx=w/e.width,sy=h/e.height,scale=Math.min(sx,sy)
    const a={x:e.a.x*sx,y:e.a.y*sy,r:e.a.r*scale}
    const b={x:e.b.x*sx,y:e.b.y*sy},r=e.b.r*scale
    const end={x:e.end.x*sx,y:e.end.y*sy}
    const final=index===4,hot=peak(e),tail=1-clamp(age/260)
    const k=power*hot,g=this.ink
    this.channel(a,end,seed,index,age,1,power*(.72*hot+.28*tail),.85*k)
    if(k>0){
      const size=r*(final?4.5:2.5+.18*index)
      this.sprite('flash',end,size,size,.31+index*1.28,k*(final ? .95:.69))
      g.circle(b.x,b.y,r).fill({color:0x6cbfff,alpha:.21*k})
      for(const id of e.neighbors){
        const s=units[id]
        if(arena.shown[id])g.circle(s.x,s.y,s.scale.x*140.5).fill({color:0x409eff,alpha:.1*k})
      }
    }
    if(!final)return
    const t=age/450,fade=power*(1-t)**2,side=3*r*(.65+1.35*(1-(1-t)**3))
    this.sprite('ring',b,side,side,.16*t,.72*fade)
    for(let i=0;i<9;i++){
      const phi=i*2.4+seed,dist=r*(.6+(1-(1-t)**2)*(1+i%3*.54))
      g.circle(b.x+Math.cos(phi)*dist,b.y+Math.sin(phi)*dist+r*t*t*.6,1+i%3*.5)
        .fill({color:0xbcedff,alpha:clamp(fade)})
    }
  }
  draw(t:Timeline,arena:Arena,units:Sprite[],w:number,h:number){
    const charge=t.chains.charge
    const active=!!(charge||t.echoes.length||arena.tracks.some(h=>h.pulse?.storm&&h.elapsed<h.times.contact))
    if(!active&&!this.visible)return false
    this.visible=active
    this.shade.clear()
    this.ink.clear()
    for(let i=0;i<this.used;i++)this.pool[i].visible=false
    this.used=0
    let dim=0
    if(charge){
      const u=charge.elapsed/introMs
      dim=clamp(u*2)*charge.power
      this.orb(t.source(0),u,charge.power,true,0)
    }
    for(const hit of arena.tracks){
      const p=hit.pulse
      if(!p?.storm||hit.elapsed>=hit.times.contact)continue
      const {a,m}=t.sample(hit),power=p.storm.power
      const u=reveal(hit.elapsed,hit.times.contact)
      if(!p.index)dim=power
      this.orb(a,p.index?hit.elapsed/hit.times.contact:0,power*(1-u),false,p.index)
      this.channel(a,m.point,t.visualSeed,p.index,m.age,u,.72*power,0)
    }
    // Share a brightness budget across overlapping peaks at minimum dash/interval.
    let total=0
    for(const e of t.echoes)total+=peak(e)*e.power
    const level=Math.min(1,1.5/(total||1))
    for(const e of t.echoes){
      if(!e.index)dim=e.power*(1-clamp(e.age/210))
      this.echo(e,arena,units,w,h,level)
    }
    if(dim>0)this.shade.rect(-8,-8,w+16,h+16).fill({color:0x000000,alpha:.12*clamp(dim)})
    return active
  }
  override destroy(){
    this.shade.destroy()
    this.pool.length=0
    super.destroy({children:true})
  }
}
