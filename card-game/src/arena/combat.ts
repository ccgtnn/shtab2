import {drawIce} from '../scene/ice.ts'
import {cueProgress} from '../animation/abilityCue.ts'
import {placementPaint} from '../scene/creature/placement.ts'
import {windCount} from './wind.ts'
import {returnPortrait} from '../scene/creature/rebirth.ts'
import {impactAt,pulseDuration} from './aftermath.ts'
import {battlePoison} from '../animation/poison.ts'
import {deathDefaults} from '../animation/death.ts'
import type {Damage} from '../domain/creatureStates.ts'
import {storm} from './storm.ts'
import {lightning} from './lightning.ts'
import {projectileFx} from './fireball.ts'
import {trajectory} from './strike.ts'
import {CanvasPen} from './arrowCanvas.ts'
import {drawContact,drawTrail} from '../scene/impactPaint.ts'
import {demise} from '../scene/creature/death.ts'
import type {Art} from './assets.ts'
import type {Match} from './match.ts'
import type {Board} from './layout.ts'
import type {targeting} from './targeting.ts'
import type {Circle} from '../scene/aim.ts'

type Pen=CanvasRenderingContext2D
function damage(c:Pen,p:Circle,value:number,age:number,style:'strike'|'storm'|'spell'='spell',loss?:Damage){
  const armor=loss?.armor??0
  value=loss?.hp??value
  if(age<0||age>=510||(!value&&!armor))return
  const t=age/510
  c.save()
  c.translate(p.x,p.y)
  if(style==='spell'){
    c.globalAlpha=Math.max(0,1-t*4)
    const glow=c.createRadialGradient(0,0,0,0,0,p.r*1.5)
    glow.addColorStop(0,'#fff4c9');glow.addColorStop(1,'#ff462000')
    c.fillStyle=glow;c.fillRect(-2*p.r,-2*p.r,4*p.r,4*p.r)
  }else if(style==='strike'){
    const pop=Math.min(1,age/125)
    const scale=1-.55*(1-pop)**3+.33*Math.sin(pop*Math.PI)
    c.scale(scale,scale)
  }
  c.globalAlpha=Math.min(1,4*(1-t))
  c.font='bold '+Math.max(18,p.r*.84)+'px Georgia'
  c.lineWidth=4;c.strokeStyle=style==='storm'?'#141643':'#580c18';c.fillStyle=style==='storm'?'#e1faff':'#fff3cb';c.textAlign='center'
  const y=p.r*(.22-t)
  if(value){c.strokeText('−'+value,0,y);c.fillText('−'+value,0,y)}
  if(armor){
    c.strokeStyle='#142944';c.fillStyle='#aeeaff'
    const top=value?y-Math.max(19,p.r*.85):y
    c.strokeText('−'+armor,0,top);c.fillText('−'+armor,0,top)
  }
  c.restore()
}

export function combat(b:Board,match:Match,actors:ReturnType<Art['portraits']>,aim:ReturnType<typeof targeting>,art:Art){
  const {arena,field}=match
  let flight:ReturnType<typeof trajectory>|undefined
  let signal:ReturnType<typeof placementPaint>|undefined,signalId:number|undefined
  const deaths=new Map<number,ReturnType<typeof demise>>()
  const ids=[...match.ids(1),...match.ids(0)]
  return (c:Pen,t:number)=>{
    const hit=match.strike?.hit
    if(match.strike&&flight?.hit!==hit)flight=trajectory(match.strike,field.points,arena,b)
    const m=hit&&flight?.sample()
    if(m&&flight){
      c.save()
      c.translate(m.dx*m.shake,m.dy*m.shake)
    }
    const shot=match.shot
    if(match.casting)storm(c,match,b,art)
    if(!match.casting&&!hit)deaths.clear()
    let active=!!match.aftermath||match.casting||!!m||aim.selected!==undefined
    for(const side of b.sides){
      const enemy=side.side===1
      const pivot=enemy&&hit?.to===arena.enemyHero?m?.target:side
      const r=b.hero,x=pivot?.x??side.x,y=pivot?.y??side.y
      const heroId=enemy?arena.enemyHero:arena.ownHero
      c.drawImage(actors.hero(side.side,arena.shown[heroId],arena.baseHP[heroId],match.states.get(heroId).armor??0,match.states.get(heroId).freeze),x-r*1.26,y-r*1.26,2.52*r,2.52*r)
      if(aim.available(heroId)&&aim.target!==heroId){
        c.save();c.strokeStyle=aim.intent==='attack'?'#ffbf32':aim.intent==='beneficial'?'#35ff83':'#ff3245'
        c.lineWidth=3;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();c.restore()
      }
    }
    function draw(id:number){
      const age=m?.age??match.spells.contacts.get(id)?.age??-1
      const preview=match.play.preview?.source===id?match.play.preview.card:undefined
      if(id===match.play.arriving||(age<0&&!arena.shown[id]&&!preview))return
      const p=field.points[id],attacking=hit?.from===id
      const pose=attacking?m?.attacker:hit?.to===id?m?.target:undefined
      const scale=p.r/173*(attacking&&m?m.attacker.scale:1)
      c.save();c.translate(pose?.x??p.x,pose?.y??p.y);c.rotate(pose?.angle??0);c.scale(scale,scale)
      const ally=arena.friendly(id)
      const effects=match.states.get(id)
      const cue=match.cries.cue
      if(cue?.id===id){
        const legend=!!arena.card(id)?.legend
        const overrides=art.style.byRarity[legend?'legend':'normal'].placement
        const progress=cueProgress({start:0,loop:false},cue.age/1000,overrides?.placementSpeed??art.style.unit.placementSpeed)
        if(progress<1){
          if(!signal||signalId!==id){
            signalId=id
            signal=placementPaint(c,{...art.style.unit,...overrides,legend})
          }
          signal(progress)
          active=true
        }
      }
      const state=preview?'chosen':aim.state(id)??(effects.freeze||!ally||match.enemyTurn||attacking||arena.closed?'normal':
        match.readiness(id))
      const poisoned=!!(attacking?hit?.reply:hit?.to===id?hit.direct:undefined)?.poison
      const layer=actors.unit(arena,id,state,effects,t,poisoned,p.r/173,effects.windfury?windCount(match,id,attacking&&age<0):undefined,preview)
      const deathAge=poisoned?age-battlePoison.death:age
      const progress=poisoned?Math.min(1,Math.max(0,(age-battlePoison.onset)/battlePoison.duration)):1
      const rise=match.aftermath?.rise(id)
      if(rise!==undefined){
        returnPortrait(layer,art.flames())(c,rise,t,id)
      }else if(!arena.shown[id]&&deathAge>=0){
        if(!deaths.has(id))deaths.set(id,demise(layer,art.style.unit.deathStyle,art.style.unit.reactionPower))
        deaths.get(id)!(c,Math.min(1,deathAge/(poisoned?deathDefaults.duration:500)),t,id)
      }else active=layer(c,t,id,undefined,progress,poisoned?actors.venom:undefined)||active
      c.restore()
    }
    for(const id of ids)if(id!==hit?.from)draw(id)
    if(hit&&m&&flight){
      c.save()
      c.globalCompositeOperation='lighter'
      drawTrail(new CanvasPen(c),m,flight.a,hit,flight.a.r)
      c.restore()
      draw(hit.from)
      c.save()
      drawContact(new CanvasPen(c),m,flight.a,flight.b,hit)
      c.restore()
      // Leave both numbers at the collision while the attacker returns home.
      const anchor=(r:number,side:number)=>({x:m.point.x+side*m.nx*r,y:m.point.y+side*m.ny*r,r})
      damage(c,anchor(flight.a.r,-1),hit.counter,m.age,'strike',hit.reply)
      damage(c,anchor(flight.b.r,1),arena.power(hit.from),m.age,'strike',hit.direct)
      c.restore()
    }
    const ice=match.cries.ice.shot
    if(ice){
      drawIce(c,ice,field.points[ice.from],field.points[ice.to])
      active=true
    }
    if(shot)projectileFx(c,shot,field.points[arena.ownHero],field.points[shot.to],art)
    else if(match.casting)lightning(c,match,art)
    for(const [id,{hit,age}] of match.spells.contacts){
      damage(c,field.points[id],hit.pulse!.damage,age,hit.pulse!.storm?.spell==='tempest'?'storm':'spell',hit.direct)
    }
    const sequence=match.aftermath
    if(sequence)for(const trigger of sequence.triggers){
      const {id,start,to,loss}=trigger
      const age=sequence.age-start
      if(age<0||age>=pulseDuration)continue
      const p=field.points[id]
      const layer=actors.unit(arena,id,'normal',match.states.get(id),t,false,p.r/173)
      c.save();c.translate(p.x,p.y);c.scale(p.r/173,p.r/173)
      layer.pulse?.(c,age/pulseDuration)
      c.restore()
      if(loss){
        const hero=field.points[to]
        const multiple=sequence.triggers.some(other=>other.to===to&&other!==trigger)
        const offset=multiple?[-.67,.67,0][trigger.lane%3]:0
        damage(c,{...hero,x:hero.x+hero.r*offset,r:multiple?hero.r*.8:hero.r},0,age-impactAt,'spell',loss)
      }
    }
    return active
  }
}
