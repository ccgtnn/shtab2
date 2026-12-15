import {Container,Sprite,type Texture} from 'pixi.js'
import {clamp} from '../animation/death.ts'
import {spells} from '../animation/magic.ts'
import {network,surge} from '../animation/tempest.ts'
import type {Echo} from '../animation/thunder.ts'
import type {Timeline} from '../animation/timeline.ts'
import type {Arena} from '../animation/arena.ts'
import type {LightningArt} from './lightningArt.ts'
import {rim,type Point} from './aim.ts'

// Draw behind portraits. A single sky, shared trunks and one set of branch sprites.
export class TempestLayer extends Container{
  private pool:Sprite[]=[]
  private used=0
  private art:LightningArt
  private plates:Texture[]
  constructor(art:LightningArt,plates:Texture[]){
    super()
    this.art=art
    this.plates=plates
    this.zIndex=-1
  }
  private tile(texture:Texture,p:Point,w:number,h:number,angle:number,alpha:number,tint=0xffffff,add=false){
    if(alpha<.002)return
    let s=this.pool[this.used++]
    if(!s){
      s=this.addChild(new Sprite(texture))
      s.anchor.set(.5)
      this.pool.push(s)
    }
    s.texture=texture
    s.visible=true
    s.tint=tint
    s.blendMode=add?'add':'normal'
    s.position.set(p.x,p.y)
    s.scale.set(w/texture.width,h/texture.height)
    s.rotation=angle
    s.alpha=clamp(alpha)
  }
  draw(t:Timeline,arena:Arena,w:number,h:number){
    const cast=t.magic.pending.find(c=>c.kind==='tempest')
    const flight=arena.tracks.find(v=>v.pulse?.storm?.spell==='tempest'&&v.elapsed<v.times.contact)
    // A previous cast may still be fading when the next one lands.
    let first:Echo|undefined
    for(const e of t.echoes)if(e.spell==='tempest'&&e.index===0)first=e
    const active=!!(cast||flight||first)
    if(!active&&!this.visible)return
    this.visible=active
    for(let i=0;i<this.used;i++)this.pool[i].visible=false
    this.used=0
    if(!active)return
    const power=cast?.power??flight?.pulse?.storm?.power??first!.power
    const {charge,dash}=spells.tempest
    const ms=charge+(cast?-cast.wait:flight?flight.elapsed:dash+first!.age)
    const intensity=clamp(ms/350)*(1-clamp((ms-800)/800))**1.35*power
    const hero=rim(t.points[arena.enemyHero])
    const flicker=ms>350&&ms<650?Math.sin(Math.PI*(ms-350)/300)**2*(.56+.44*Math.sin(ms*.051)):0
    const hot=first?surge(first.age,first.fresh):0
    const width=Math.max(170,w*.52)
    for(let i=0;i<2&&this.plates.length;i++){
      const drift=(ms/1600-.5)*(i?1:-1)
      for(let j=0;j<5;j++){
        const p={x:w*(.025+j*.24)+drift*width*.26,y:h*(.071+i*.047+.021*Math.sin(j*4+i+ms*.002))}
        this.tile(this.plates[(i+j)%2],p,width,h*(i ? .29:.39),drift*.12,
          intensity*(i ? .84:.9),i?0x8795ba:0x526499)
        if(!i){
          const glow=flicker*(.5+.45*Math.sin(j*4+ms*.021))+hot*.45
          this.tile(this.art.flash,p,width*.8,h*.29,j,glow*power*.72,0x80caff,true)
        }
      }
    }
    if(flicker)this.lines(t,hero,[],w,h,flicker*power,Math.floor(ms/90))
    if(first&&first.age<340){
      const age=first.age
      const hits=t.echoes.filter(e=>e.spell==='tempest'&&e.age===age)
      this.lines(t,hero,hits,w,h,(hot+.13*(1-first.age/340))*first.power,first.age<100?0:1)
    }
  }
  private lines(t:Timeline,hero:ReturnType<typeof rim>,hits:Echo[],w:number,h:number,alpha:number,pass:number){
    const row=hits.map(e=>({x:e.b.x*w/e.width,y:e.b.y*h/e.height,r:e.b.r*Math.min(w/e.width,h/e.height)}))
    for(const {a,b,span,strength} of network(hero,row,t.visualSeed+pass)){
      const angle=Math.atan2(b.y-a.y,b.x-a.x)
      const p={x:(a.x+b.x)/2,y:(a.y+b.y)/2}
      this.tile(this.art.streak,p,Math.hypot(b.x-a.x,b.y-a.y),span,angle,alpha*strength,0xbfe6ff,true)
    }
  }
  override destroy(){
    super.destroy({children:true})
    this.pool.length=0
    for(const texture of this.plates)texture.destroy(true)
  }
}
