import {defaults,frostTail,isFrost} from '../animation/frost.ts'
import {drawFrost} from './frost.ts'
import {lifeAction} from './creature/lifeFlow.ts'
import {rebirthActionPhase,returnFire} from './creature/rebirth.ts'
import {traitPainter} from './creature/traitAction.ts'
import {cloakAction} from './creature/veil.ts'
import {freeze} from './states/freeze.ts'
import {barrier} from './states/barrier.ts'
import {stateActionPhase} from './states/model.ts'
import {burnAction} from './burnSheet.ts'
import {ending} from '../domain/combatFx.ts'
import {preset,type ActionFx} from '../domain/actionFx.ts'
import type {Circle} from './aim.ts'
import type {CardArt} from '../workshop/cardArt.ts'
import {projectileFx} from '../arena/fireball.ts'
import {drawArc} from '../arena/lightning.ts'
import {projectile,fireTiming} from '../animation/firePath.ts'
import {sky,type Strike} from '../animation/magic.ts'
import {lifetime} from '../animation/thunder.ts'
import {gather,isIce} from '../animation/ice.ts'
import {drawIce} from './ice.ts'
import {scenario,type Style} from '../animation/reaction.ts'
import {reactionLight} from './reaction.ts'
import {bindings} from './creature/silence.ts'
import {sphereMotion} from './creature/sphere.ts'
import {divine} from './states/divine.ts'
import {stamp} from './states/shared.ts'
import {rattleLayer} from './creature/rattle.ts'
import {layerCache} from './creature/cache.ts'
import {places} from './creature/marks.ts'
import {cutFrame,deathEffect,type Fragments} from './matchDeath.ts'

type Art=Pick<CardArt,'flames'|'fire'|'trail'|'rock'|'burst'|'flash'|'ring'|'orb'|'style'|'clouds'>
type Pen=CanvasRenderingContext2D
const cache=layerCache()
const seals=new WeakMap<Art,Map<Style,ReturnType<typeof bindings>>>()
const pulses=new WeakMap<Art,Map<Style,ReturnType<typeof rattleLayer>>>()
function style(value:string|undefined,fallback:Style){
  return value==='A'||value==='B'||value==='C'?value:fallback
}

// Freeze the victim's portrait before the arena frees its slot.
export function deathSource(paint:(c:Pen)=>void,pull=false){
  const base=document.createElement('canvas')
  base.width=base.height=448
  const c=base.getContext('2d')!
  c.translate(224,224)
  paint(c)
  let pieces:Fragments|undefined
  return {base,live:base,fragments:()=>pieces??=cutFrame(base,pull)}
}
// A cosmetic shatter on a non-lethal action uses a copy and leaves the unit intact.
const echoes=new WeakMap<object,ReturnType<typeof deathSource>>()
function portraitEcho(c:Pen,b:Circle,key:object,pull:boolean){
  if(!echoes.has(key)){
    const m=c.getTransform(),r=b.r*m.a
    echoes.set(key,deathSource(p=>{
      p.beginPath();p.arc(0,0,136,0,Math.PI*2);p.clip()
      p.drawImage(c.canvas,b.x*m.a+m.e-r,b.y*m.d+m.f-r,r*2,r*2,-173,-173,346,346)
    },pull))
  }
  return echoes.get(key)!
}
function hue(color:string){
  const [r,g,b]=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16))
  return Math.atan2(Math.sqrt(3)*(g-b),2*r-g-b)
}
function tint(c:Pen,fx:ActionFx){
  const original=preset(fx.visual).color
  if(fx.color!==original)c.filter='hue-rotate('+(hue(fx.color)-hue(original))+'rad)'
  return original
}
function fire(c:Pen,art:Art,a:Circle,b:Circle,fx:ActionFx,elapsed:number){
  const kind=fx.variant==='meteor'?'meteor':'fireball',timing=fireTiming[kind]
  const time=elapsed/fx.ms*(timing.charge+timing.flight)
  const u=Math.min(1,Math.max(0,(time-timing.charge)/timing.flight))
  const matrix=c.getTransform()
  const frame={width:c.canvas.width/(matrix.a||1),height:c.canvas.height/(matrix.d||1)}
  const scene={own:a,enemy:b,target:b,frame,hero:true}
  const side=b.x>frame.width/2?-1:1
  const at=(t:number)=>projectile(kind,side,t,scene)
  const trail:Circle[]=[]
  for(let ms=0;ms<u*timing.flight;ms+=20)trail.push(at(ms/timing.flight))
  const age=Math.max(0,elapsed-fx.ms)*timing.tail/400
  projectileFx(c,{kind,head:at(u),trail,charge:Math.min(timing.charge,time),age,
    hit:u>0?{elapsed:u*timing.flight}:undefined,impact:elapsed>=fx.ms},a,b,art)
}
function storm(c:Pen,art:Art,a:Circle,b:Circle,fx:ActionFx,elapsed:number){
  const spell=fx.variant==='chain'?undefined:(fx.variant??'bolt') as Strike
  const age=elapsed-fx.ms,t=Math.min(1,elapsed/fx.ms)
  c.globalCompositeOperation='lighter'
  if(age<0){
    if(spell==='tempest'){
      c.globalAlpha=t
      c.drawImage(art.clouds[0],b.x-b.r*2,Math.max(0,b.y-b.r*2.4),b.r*4,b.r*1.5)
    }else if(spell!=='spark'){
      const p=spell==='judgment'?sky(b,spell,0):a
      const r=p.r*(.15+t)*(spell==='judgment'?1.65:1)
      c.drawImage(art.orb,p.x-r,p.y-r,2*r,2*r)
    }
  }
  drawArc(c,art,a,b,spell,age<0?age:age*lifetime(0,spell)/400,elapsed,fx.ms)
}

// The rules already chose the recipients. A simultaneous cast paints one storm.
export function actionPainter(art:Art,background:HTMLCanvasElement,isHero:(target:Circle)=>boolean=()=>false,
  traits:(target:Circle)=>{legend:boolean,guarded:boolean,returning?:boolean}=()=>({legend:false,guarded:false})){
  const trait=traitPainter(art.style)
  function paintTrait(c:Pen,fx:ActionFx,to:Circle,elapsed:number){
    c.save()
    tint(c,fx)
    trait(c,fx,to,elapsed,isHero(to),traits(to))
    c.restore()
  }
  function behind(c:Pen,fx:ActionFx,to:Circle|undefined,elapsed:number){
    if((fx.visual==='taunt'||fx.visual==='aura')&&to&&elapsed>=0&&elapsed<fx.ms+400)paintTrait(c,fx,to,elapsed)
  }
  const groups:{fx:ActionFx,from:Circle,elapsed:number,row:Circle[]}[]=[]
  function draw(c:Pen,fx:ActionFx,from:Circle,to:Circle,elapsed:number,victim?:ReturnType<typeof deathSource>,instance:object=fx){
    if(!from||!to||elapsed<0||elapsed>=fx.ms+400)return
    if(fx.visual==='taunt'||fx.visual==='aura')return
    if(fx.visual==='windfury'||fx.visual==='poison'||fx.visual==='poisonMark'||
      fx.visual==='lifestealMark'||fx.visual==='rebirthMark')return paintTrait(c,fx,to,elapsed)
    // A real return already paints the fire around the rising portrait.
    if(fx.visual==='rebirth'&&traits(to).returning)return
    if(fx.visual==='lifesteal'||fx.visual==='rebirth'){
      c.save()
      tint(c,fx)
      if(fx.visual==='lifesteal'){
        const tier=art.style.byRarity[traits(to).legend?'legend':'normal'].lifesteal
        const unit=art.style.unit
        lifeAction(c,from,to,elapsed,fx.ms,{
          lifePower:fx.lifePower??tier?.lifePower??unit.lifePower,
          lifeSpeed:fx.lifeSpeed??tier?.lifeSpeed??unit.lifeSpeed,
          lifestealColor:fx.lifestealColor??tier?.lifestealColor??unit.lifestealColor
        })
      }else{
        const hero=isHero(to),scale=to.r*(hero?.89/136:1/173)
        c.translate(to.x,to.y-(hero?to.r*.05:0))
        c.scale(scale,scale)
        returnFire(c,art.flames(),rebirthActionPhase(elapsed,fx.ms),()=>{})
      }
      c.restore()
      return
    }
    if(fx.visual==='cloak'){
      c.save()
      tint(c,fx)
      cloakAction(c,background,to,art.style.unit,fx,elapsed,isHero(to))
      c.restore()
      return
    }
    if(fx.visual==='freeze'&&fx.variant&&isFrost(fx.variant)){
      const group=groups.find(g=>g.fx===fx&&g.from===from&&g.elapsed===elapsed)
      if(group)group.row.push(to)
      else groups.push({fx,from,elapsed,row:[to]})
      return
    }
    drawAction(c,fx,from,to,elapsed,art,victim,instance)
  }
  function flush(c:Pen){
    for(const {fx,from,elapsed,row} of groups)drawAction(c,fx,from,row[0],elapsed,art,undefined,fx,row)
    groups.length=0
  }
  return {behind,draw,flush}
}

function drawAction(c:Pen,fx:ActionFx,a:Circle,b:Circle,elapsed:number,art:Art,victim:ReturnType<typeof deathSource>|undefined,instance:object,row?:Circle[]){
  const unit=art.style.unit,variant=fx.variant
  const t=elapsed/(fx.ms+400)
  const from=a.x===b.x&&a.y===b.y?{...a,y:a.y-2.5*a.r}:a
  c.save()
  const original=tint(c,fx)
  switch(fx.visual){
    case 'burn':burnAction(c,art,b,variant,t);break
    case 'fire':fire(c,art,from,b,fx,elapsed);break
    case 'barrier':case 'freeze':{
      if(row&&variant&&isFrost(variant)){
        // Fit the workshop tail to the shared cosmetic window. No fullscreen
        // dimmer here: a chain may have several beams active in the same frame.
        const age=Math.max(0,elapsed-fx.ms)
        drawFrost(c,{...defaults(variant),flightMs:fx.ms,from,targets:row.map((_,i)=>i),
          elapsed:Math.min(elapsed,fx.ms)+age*frostTail/400},row,0,0,true)
      }else{
        const {level,burst}=stateActionPhase(elapsed,fx.ms)
        const runes=fx.visual==='barrier'
        const effect=runes?barrier:freeze
        const power=runes?fx.barrierPower??unit.barrierPower:unit.freezePower
        const speed=runes?fx.barrierSpeed??unit.barrierSpeed:unit.freezeSpeed
        const scale=b.r/173*1.36
        c.translate(b.x,b.y)
        c.scale(scale*(unit.shape==='circle'?1:unit.ratio/100),scale)
        c.globalAlpha*=power/100
        effect.paint(c,stamp(effect),elapsed*.001*speed/100,level,burst,unit)
      }
      break
    }
    case 'ice':
      drawIce(c,{variant:variant&&isIce(variant)?variant:'shard',from:0,to:1,
        elapsed,power:1,flight:fx.ms-gather},from,b)
      break
    case 'lightning':storm(c,art,from,b,fx,elapsed);break
    case 'silence':{
      const icon=style(variant,art.style.silence)
      if(!seals.has(art))seals.set(art,new Map())
      const map=seals.get(art)!
      if(!map.has(icon))map.set(icon,bindings({...unit,silence:icon},cache.links(2)))
      c.translate(b.x,b.y)
      c.scale(b.r/173,b.r/173)
      c.globalAlpha*=Math.min(1,t*5,(1-t)*4)
      map.get(icon)!(c,elapsed/1000,0)
      break
    }
    case 'shield':{
      const shell=divine[style(variant,unit.divineStyle)]
      const size=b.r*unit.divineSize/10000,time=elapsed*.001*unit.divineSpeed/100
      const level=Math.min(1,t*4,(1-t)*4)
      c.translate(b.x,b.y);c.scale(size,size)
      c.globalAlpha=unit.divinePower/100
      sphereMotion(c,unit,time,level)
      shell.paint(c,stamp(shell),time,level,0,unit)
      break
    }
    case 'rattle':{
      const icon=style(variant,unit.rattleIcon)
      if(!pulses.has(art))pulses.set(art,new Map())
      const map=pulses.get(art)!
      if(!map.has(icon)){
        const s={...unit,rattle:true,rattleIcon:icon}
        const origin=places(s).find(p=>p.key==='rattle')!
        map.set(icon,rattleLayer(cache,s,origin,2))
      }
      c.translate(b.x,b.y);c.scale(b.r/173,b.r/173)
      map.get(icon)!(c,t)
      break
    }
    case 'destroy':{
      const kind=ending(variant,unit.deathStyle)
      const source=victim??portraitEcho(c,b,instance,kind==='B')
      const scale=b.r/173
      c.translate(b.x,b.y);c.scale(scale,scale)
      deathEffect(c,source,kind,t,unit.reactionPower/100,Math.round(24*unit.reactionPower/100))
      break
    }
    default:{
      const reaction=fx.visual==='heal'?'heal':variant==='boost'||variant==='guard'?variant:'buff'
      const plan=scenario({hp:1,maxHP:2,armor:0,attack:1,amount:1,hitStyle:unit.hitStyle,reactionSpeed:100,reaction})
      c.filter='none'
      if(fx.visual==='debuff'){c.translate(0,2*b.y);c.scale(1,-1)}
      reactionLight(c,{...plan,stats:plan.after,contact:false,running:true,age:t*750},b.x,b.y,b.r,unit.reactionPower,
        fx.visual==='debuff'||fx.color!==original?fx.color:undefined)
    }
  }
  c.restore()
}
