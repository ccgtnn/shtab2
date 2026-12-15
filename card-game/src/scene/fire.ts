import {Container,Graphics,Sprite,type Texture} from 'pixi.js'
import type {Shot} from '../animation/fire.ts'
import type {Arena} from '../animation/arena.ts'
import {clamp} from '../animation/death.ts'
import {fireTiming,projectile,type Scene} from '../animation/firePath.ts'
import {rim,type Point,type Circle} from './aim.ts'
import type {FireArt} from './fireArt.ts'
import {FireShards} from './fireShards.ts'
import {FireRibbon} from './fireRibbon.ts'

const tau=Math.PI*2
const direction=(angle:number)=>({x:Math.cos(angle),y:Math.sin(angle)})

export class FireLayer extends Container{
  private art:FireArt
  private ribbons:FireRibbon[]=[]
  private sprites:Sprite[]=[]
  private fx=this.addChild(new Graphics())
  private used=0
  private paths=0
  private fragments:FireShards[]=[]
  private rocks=0
  private smoke:Texture[]
  private light=1
  private sparks=0
  constructor(art:FireArt,smoke:Texture[]=[]){
    super()
    this.art=art
    this.smoke=smoke
    this.zIndex=2.12
    this.fx.blendMode='add'
  }
  private image(key:keyof FireArt|Texture,p:Point,w:number,h:number,angle:number,alpha:number,tint=0xffffff,add=true){
    if(alpha<.004)return
    const texture=typeof key==='string'?this.art[key]:key
    let s=this.sprites[this.used++]
    if(!s){
      s=new Sprite(texture)
      s.anchor.set(.5)
      this.sprites.push(s)
      this.addChildAt(s,this.children.length-1)
    }
    s.texture=texture
    s.visible=true
    s.blendMode=add?'add':'normal'
    s.alpha=clamp(alpha*(add?this.light:1))
    s.position.set(p.x,p.y)
    s.rotation=angle
    s.tint=tint
    s.scale.set(w/s.texture.width,h/s.texture.height)
  }
  private glow(p:Point,r:number,alpha:number,tint=0xff680d){
    this.image('haze',p,r*2,r*2,0,alpha,tint)
  }
  private spark(x:number,y:number,dx:number,dy:number,k:number,width:number){
    if(k<=0)return
    this.fx.moveTo(x,y).lineTo(x+dx,y+dy)
      .stroke({color:width>1.4?0xffb33a:0xffdd83,width,alpha:clamp(k*this.light),cap:'round'})
  }
  private ball(p:Point,r:number,u:number,k:number){
    this.glow(p,r*2.45,.52*k)
    this.image('core',p,r*3.48,r*3.48,u*3.9,k)
    this.image('core',p,r*2.25,r*2.4,-u*5.1,.52*k,0xffcc77)
    this.glow(p,r*.73,.76*k,0xffec9e)
  }
  private charge(s:Shot,scene:Scene){
    const {target:b,own}=scene
    const u=s.charge/fireTiming[s.kind].charge,k=s.power
    if(s.kind==='meteor'){
      const a=projectile(s.kind,s.side,0,scene)
      const p={x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u}
      this.image('haze',p,b.r*(5+3*u),b.r*4,-s.side*.47,.68*k*u,0x150c12,false)
      this.fx.circle(b.x,b.y,b.r*1.04).stroke({color:0xff8120,width:1.8,alpha:clamp(u*k*this.light)})
      this.glow(b,b.r*1.8,u*k*.23)
      return
    }
    const p=projectile(s.kind,s.side,0,scene)
    const growth=clamp(u*1.24)
    const squeeze=clamp((u-.79)/.21)
    this.ball(p,p.r*growth*(1.36-.38*squeeze),u*.63,k*growth)
    this.fx.arc(own.x,own.y,own.r,-2.64,-.5).stroke({width:2.3,color:0xffb433,alpha:clamp(growth*k*this.light)})
    for(let i=0;i<Math.min(this.sparks,14);i++){
      const f=clamp(u*1.34-(i%4)*.11),v=direction(i*2.4+f*.9)
      const d=own.r*(1.25+i%3*.49)*(1-f)**1.4
      this.spark(p.x+v.x*d,p.y+v.y*d,v.x*5,v.y*5,k*Math.sin(Math.PI*f),1+i%2)
    }
  }
  private flight(s:Shot,scene:Scene){
    const p=s.head,r=p.r,k=s.power,heavy=s.kind==='meteor'
    const u=clamp(s.hit!.elapsed/fireTiming[s.kind].flight)
    if(heavy){
      const b=scene.target
      this.image('haze',b,b.r*(6-2*u),b.r*(4-u),0,k*(.65-.29*u),0x180b10,false)
      this.fx.circle(b.x,b.y,b.r*1.04).stroke({width:1.5,color:0xff6923,alpha:clamp(k*this.light*(1-u))})
      this.glow(p,r*2.4,.72*k)
      this.image('core',p,3.64*r,3.64*r,-s.side*2*u,.7*k)
      this.image('rock',p,r*2.61,r*2.61,s.side*(.36*u+.93*u*u),k,0xffffff,false)
      this.glow({x:p.x-s.side*r*.42,y:p.y+r*.38},r*.9,.23*k)
    }else{
      // Pull light down between ignition and the short terminal flare.
      this.ball(p,r,.63+u,k*(1-.37*Math.sin(u*Math.PI)))
    }
    const trail=s.trail
    for(let i=0;i<Math.min(18,this.sparks)&&trail.length>1;i++){
      const ms=s.hit!.elapsed
      const birth=ms-((ms+i*109)%240)
      if(birth<20)continue
      const j=Math.floor(birth/20)
      const p0=trail[j-1],p1=trail[j]
      const f=birth/20-j,t=(ms-birth)/240
      const vx=p1.x-p0.x,vy=p1.y-p0.y
      const coast=f+t*(2-t)*1.5,spread=p1.r*(.68+.85*t)
      const x=p0.x+vx*coast+Math.sin(i*2.4)*spread
      const y=p0.y+vy*coast+Math.cos(i*2.4)*spread-p1.r*t*t
      this.spark(x,y,vx*.31,vy*.31,k*(1-t),1+i%2*.7)
    }
  }
  private impact(s:Shot){
    const {point:p,dx,dy,b}=s.impact!
    const heavy=s.kind==='meteor',k=s.power,age=s.age
    const r=Math.max(p.r,b.r*.59)
    const t=clamp(age/fireTiming[s.kind].tail),a=Math.atan2(dy,dx)
    const peak=s.fresh&&age<165?1:(1-clamp((age-25)/95))**2
    if(heavy){
      const press=clamp(age/82)
      if(press<1){
        const center={x:p.x-dx*r*(1-press),y:p.y-dy*r*(1-press)}
        this.image('rock',center,r*2.6*(1-press),r*2.6*(1+.26*press),a,k*(1-press),0xffb390,false)
      }
      for(let i=0;i<6;i++){
        const drift=direction(i*2.4)
        const q={x:p.x+drift.x*r*(.52+1.48*t),y:p.y+drift.y*r*.92-r*1.74*t}
        this.image(this.smoke[i%2]??'haze',q,r*(2.3+2*t),r*(1.9+2*t),i+t,
          .55*k*this.light*Math.sin(Math.PI*t),0xc68d65,false)
      }
      this.glow(p,r*(2.9+t),k*.57*(1-t)**2,0xe22a08)
      const wave=clamp(age/320)
      if(wave<1)this.fx.circle(p.x,p.y,r*(.6+3.45*(1-(1-wave)**2)))
        .stroke({width:4-3*wave,color:0xff7724,alpha:clamp(k*this.light*.52*(1-wave)**2)})
    }
    const burst=clamp(age/(heavy?420:240)),size=r*(heavy?7.1:5.9)*(.47+.53*(1-(1-burst)**3))
    this.image('burst',p,size,size,a+.23*burst,k*(1-burst)**1.7)
    this.glow(p,r*(heavy?2:1.52),k*peak,0xfff1ba)
    if(heavy&&age<880){
      let pieces=this.fragments[this.rocks++]
      if(!pieces){
        pieces=this.addChildAt(new FireShards(this.art.rock),this.children.length-1)
        this.fragments.push(pieces)
      }
      pieces.fly(p,r,age,k)
    }
    for(let i=0;i<this.sparks;i++){
      const ember=i%3===0,u=clamp(t*(ember?1:1.6+(i%4)*.38))
      const angle=heavy||ember?i*2.4:a+1.14*Math.sin(18.4*i)
      const v=direction(angle),d=r*(.38+(i%5*.58+1.75)*(1-(1-u)**3))
      const x=p.x+v.x*d,y=p.y+v.y*d+r*u*u*(ember?-1.52:1.7)
      const streak=(1-u)*r*(ember ? .06:.46)
      this.spark(x,y,v.x*streak,v.y*streak,k*(1-u*u),ember?2:1.27)
    }
  }
  draw(shots:Shot[],arena:Arena,points:Circle[],units:Sprite[],width:number,height:number){
    if(!this.visible&&!shots.length)return false
    this.visible=!!shots.length
    this.fx.clear()
    for(let i=0;i<this.used;i++)this.sprites[i].visible=false
    for(let i=0;i<this.paths;i++)this.ribbons[i].visible=false
    for(let i=0;i<this.rocks;i++)this.fragments[i].visible=false
    this.used=this.paths=this.rocks=0
    if(!this.visible)return false
    this.light=1/Math.sqrt(shots.length)
    this.sparks=Math.min(36,Math.floor(84/shots.length))
    const own=rim(points[arena.ownHero]),enemy=rim(points[arena.enemyHero])
    for(const s of shots){
      if(!s.power)continue
      const scene={own,enemy,target:rim(points[s.to]),hero:s.to===arena.enemyHero,frame:{width,height}}
      if(!s.hit){this.charge(s,scene);continue}
      if(s.age<(s.kind==='meteor'?116:95)){
        let ribbon=this.ribbons[this.paths++]
        if(!ribbon){
          ribbon=this.addChildAt(new FireRibbon(this.art.trail),0)
          this.ribbons.push(ribbon)
        }
        ribbon.follow(s,this.light*s.power)
      }
      if(!s.impact)this.flight(s,scene)
      else{
        this.impact(s)
        if(s.kind==='meteor'&&s.age<225){
          const u=s.age/225
          for(const id of s.hit.pulse!.neighbors){
            if(!arena.shown[id]||arena.busy(id))continue
            const p=units[id]
            p.x+=Math.sign(p.x-s.impact.b.x)*s.impact.b.r*.083*Math.sin(u*tau)*(1-u)**2
          }
        }
      }
    }
    return true
  }
  override destroy(){
    const buffers=[...this.ribbons,...this.fragments].map(r=>r.geometry)
    super.destroy({children:true})
    for(const b of buffers)b.destroy(true)
    this.sprites=[]
    this.ribbons=[]
    this.fragments=[]
  }
}
