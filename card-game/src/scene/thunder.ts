import type {Sprite,Texture} from 'pixi.js'
import {clamp} from '../animation/death.ts'
import {introMs,peak,reveal,type Echo} from '../animation/thunder.ts'
import type {Timeline} from '../animation/timeline.ts'
import type {Arena} from '../animation/arena.ts'
import type {LightningArt} from './lightningArt.ts'
import {TempestLayer} from './tempest.ts'
import {Electricity} from './electricity.ts'
import {chargeSpell,lead,discharge} from './spells.ts'

export class ThunderLayer extends Electricity{
  readonly sky:TempestLayer
  constructor(art:LightningArt,plates:Texture[]=[]){
    super(art)
    this.sky=new TempestLayer(art,plates)
  }
  override destroy(){
    this.sky.destroy()
    super.destroy()
  }
  private echo(e:Echo,arena:Arena,units:Sprite[],w:number,h:number,level:number){
    const {age,index,seed}=e,power=e.power*level
    const sx=w/e.width,sy=h/e.height,scale=Math.min(sx,sy)
    const a={x:e.a.x*sx,y:e.a.y*sy,r:e.a.r*scale}
    const b={x:e.b.x*sx,y:e.b.y*sy,r:e.b.r*scale},r=b.r
    const end={x:e.end.x*sx,y:e.end.y*sy}
    if(e.spell)return discharge(this,e,a,b,end)
    const final=index===4,hot=peak(e),tail=1-clamp(age/260)
    const k=power*hot,g=this.ink
    this.channel(a,end,seed,index,age,1,power*(.72*hot+.28*tail),.85*k)
    if(k>0){
      const size=r*(final?4.5:2.5+.18*index)
      this.contact(b,end,size,.31+index*1.28,k*(final ? .95:.69),.21*k)
      for(const id of e.neighbors){
        const s=units[id]
        if(arena.shown[id])g.circle(s.x,s.y,s.scale.x*140.5).fill({color:0x409eff,alpha:.1*k})
      }
    }
    if(final)this.ring(b,age/450,power,9,seed)
  }
  draw(t:Timeline,arena:Arena,units:Sprite[],w:number,h:number){
    const charge=t.chains.charge
    const active=!!(charge||t.magic.pending.length||t.echoes.length||arena.tracks.some(h=>h.pulse?.storm&&h.elapsed<h.times.contact))
    if(active||this.sky.visible)this.sky.draw(t,arena,w,h)
    if(!this.begin(active))return false
    for(const cast of t.magic.pending)if(cast.kind!=='tempest')chargeSpell(this,cast,t,arena)
    let dim=0
    if(charge){
      const u=charge.elapsed/introMs
      dim=clamp(u*2)*charge.power
      this.orb(t.source(charge.source),u,charge.power,true,0)
    }
    for(const hit of arena.tracks){
      const p=hit.pulse
      if(!p?.storm||hit.elapsed>=hit.times.contact)continue
      if(p.storm.spell==='tempest')continue
      const {a,m}=t.sample(hit),power=p.storm.power
      const u=reveal(hit.elapsed,hit.times.contact)
      if(p.storm.spell){
        lead(this,hit,a,m.point,t.visualSeed)
        continue
      }
      if(!p.index)dim=power
      this.orb(a,p.index?hit.elapsed/hit.times.contact:0,power*(1-u),false,p.index)
      this.channel(a,m.point,t.visualSeed,p.index,m.age,u,.72*power,0)
    }
    // Share a brightness budget across overlapping peaks at minimum dash/interval.
    let total=0
    for(const e of t.echoes)if(!e.spell)total+=peak(e)*e.power
    const level=Math.min(1,1.5/(total||1))
    for(const e of t.echoes){
      if(!e.spell&&!e.index)dim=e.power*(1-clamp(e.age/210))
      this.echo(e,arena,units,w,h,level)
    }
    const darkness=.12*clamp(dim)
    if(darkness>0)this.shade.rect(-8,-8,w+16,h+16).fill({color:0x000000,alpha:darkness})
    return active
  }
}
