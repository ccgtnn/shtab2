import type {burnPaint} from './burnPaint.ts'
import type {actionPainter} from '../scene/actionFx.ts'
import {exitDuration} from '../animation/cardExit.ts'
import {chipPose} from '../animation/chip.ts'
import type {duelEffects} from './duelEffects.ts'
import {auraUnderlay} from './auraPaint.ts'
import {scenario,type Frame} from '../animation/reaction.ts'
import {reactionLight,reactionBadges} from '../scene/reaction.ts'
import {drawFrost} from '../scene/frost.ts'
import {drawIce} from '../scene/ice.ts'
import {impactFrames} from '../animation/creatureImpact.ts'
import {cueProgress} from '../animation/abilityCue.ts'
import {placementFor} from './appearance.ts'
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
function drawMark(c:Pen,count:number){
  c.save()
  c.translate(-99,-124)
  c.fillStyle='#711832'
  c.strokeStyle='#ffcd75'
  c.lineWidth=6
  c.shadowColor='#230814'
  c.shadowBlur=9
  c.beginPath()
  c.arc(0,0,43,0,Math.PI*2)
  c.fill()
  c.stroke()
  c.shadowBlur=0
  c.fillStyle='#fff0c5'
  if(count===1){
    c.rotate(-.23)
    c.fillRect(-23,-23,28,39)
    c.rotate(.46)
    c.strokeStyle='#711832'
    c.strokeRect(-5,-19,28,39)
    c.fillRect(-5,-19,28,39)
  }else{
    c.textAlign='center'
    c.textBaseline='middle'
    c.font='bold 54px system-ui'
    c.fillText(String(count),0,1,64)
  }
  c.restore()
}
export function damage(c:Pen,p:Circle,value:number,age:number,style:'strike'|'storm'|'spell'='spell',loss?:Damage){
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

function gainFrame(match:Match,hero?:number):Frame|undefined{
  const guard=hero===undefined?undefined:match.guards.get(hero)
  const e=hero===undefined?match.cries.gain:guard&&{...guard,to:hero,kind:'guard' as const}
  if(!e||!match.arena.shown[e.to])return
  const {arena,states}=match
  const plan=scenario({reaction:e.kind,amount:e.amount,hitStyle:'A',reactionSpeed:100,
    hp:arena.shown[e.to]-(e.kind==='heal'?e.amount:0),maxHP:arena.maxHealth(e.to),
    attack:arena.power(e.to)-(e.kind==='buff'?e.amount:0),armor:Math.max(0,(states.get(e.to).armor??0)-(guard?.amount??0))})
  return {...plan,stats:plan.after,age:e.age,running:true,contact:false}
}

export function combat(b:Board,match:Match,actors:ReturnType<Art['portraits']>,aim:ReturnType<typeof targeting>,art:Art,effects:ReturnType<typeof duelEffects>,burns:ReturnType<typeof burnPaint>,actions:ReturnType<typeof actionPainter>,onDeath:(id:number)=>void){
  const {arena,field}=match
  let flight:ReturnType<typeof trajectory>|undefined
  const impacts=impactFrames(art.style.unit)
  let signal:ReturnType<typeof placementPaint>|undefined,lastCue:typeof match.cries.cue,signalSpeed=100
  const entrances=new Map<number,ReturnType<typeof placementPaint>>()
  const deaths=new Map<number,ReturnType<typeof demise>>()
  const ids=[...match.ids(1),...match.ids(0)]
  const underlay=auraUnderlay(b,art)
  return (c:Pen,t:number,drops?:ReadonlyMap<number,number>,flying?:ReadonlySet<number>)=>{
    const hit=match.strike?.hit
    if(match.strike&&flight?.hit!==hit)flight=trajectory(match.strike,field.points,arena,b)
    const m=hit&&flight?.sample()
    if(m&&flight){
      c.save()
      c.translate(m.dx*m.shake,m.dy*m.shake)
    }
    const shot=match.shot
    const ice=match.cries.ice.shot
    if(ice?.fx)actions.behind(c,ice.fx,field.points[ice.to],ice.elapsed)
    for(const track of arena.tracks){
      const fx=track.pulse?.fx
      if(fx&&track.elapsed<track.times.contact)actions.behind(c,fx,field.points[track.to],track.elapsed)
    }
    for(const [id,{hit,age}] of match.spells.contacts){
      const fx=hit.pulse?.fx
      if(fx)actions.behind(c,fx,field.points[id],fx.ms+age)
    }
    if(match.casting)storm(c,match,b,art)
    const gain=gainFrame(match),recipient=match.cries.gain?.to
    const death=match.cries.death
    if(!match.casting&&!hit&&!death&&!match.aftermath)deaths.clear()
    let active=!!gain||!!death||!!match.aftermath||match.casting||!!hit||aim.selected!==undefined
    for(const id of ids){
      const state=match.states.get(id)
      if(flying?.has(id)||!arena.shown[id]||(!state.aura&&!state.auras?.length)||id===match.play.arriving)continue
      const p=field.points[id],pose=id===hit?.from?m?.attacker:id===hit?.to?m?.target:undefined
      underlay(c,id,t,p,pose,!!arena.card(id)?.legend,!!state.taunt)
      active=true
    }
    const scene=effects.frame(t)
    if(scene?.running)active=true
    const changes=effects.changes
    const profile=art.style.heroChange(b.phone)
    const first=changes.sample(0,t),second=changes.sample(1,t)
    if(first?.frame||second?.frame){
      const energy=Math.max(first?.frame?.energy??0,second?.frame?.energy??0)
      c.save()
      c.fillStyle='rgba(0,0,0,'+energy*profile.dimming/100+')'
      c.fillRect(0,0,b.w,b.h)
      c.restore()
      active=true
    }
    function drawHero(side:Board['sides'][number]){
      const enemy=side.side===1
      const pivot=enemy&&hit?.to===arena.enemyHero?m?.target:!enemy&&hit?.from===arena.ownHero?m?.attacker:side
      const r=b.hero,x=pivot?.x??side.x,y=pivot?.y??side.y
      const heroId=enemy?arena.enemyHero:arena.ownHero
      const state=match.states.get(heroId)
      const player=enemy?match.duel?.rival:match.duel?.active
      const before=burns.before(heroId)
      const change=(player?.seat??side.side)?second:first
      const portrait=actors.hero(Number(side.top),before?.hp??arena.shown[heroId],arena.baseHP[heroId],before?.armor??state.armor??0,state.freeze,player,arena.power(heroId),match.secrets.count(heroId),burns.has(heroId),change,profile,match.reactions.quests?.list(heroId))
      if(!enemy&&match.canAttack(heroId)){
        c.save()
        c.strokeStyle=aim.selected===heroId?'#ffca57':'#69ffab'
        c.shadowBlur=9;c.shadowColor=c.strokeStyle;c.lineWidth=2
        c.beginPath();c.arc(x,y,r*1.02,0,Math.PI*2);c.stroke();c.restore()
      }
      effects.hero(c,portrait,x,y,r,enemy?scene?.enemy:scene?.ally)
      if(burns.has(heroId)&&arena.shown[heroId]){
        c.save()
        c.translate(x,y-r*.05)
        burns.paint(c,heroId,r*.89,r*.89)
        c.restore()
        const front=actors.front(Number(side.top))
        if(front)c.drawImage(front,x-r*1.26,y-r*1.26,r*2.52,r*2.52)
      }
      if(state.barrier||state.damageGuard){
        actors.immunity?.(c,x,y-r*.05,r,t)
        active=true
      }
      const badge=gainFrame(match,heroId)??(recipient===heroId?gain:undefined)
      if(badge){
        active=true
        const s=art.style.hero
        c.save();c.translate(x,y);c.scale(r/160,r/160)
        reactionLight(c,badge,0,0,145,s.reactionPower)
        reactionBadges(c,badge,s,s.reactionPower)
        c.restore()
      }
      if(aim.available(heroId)&&aim.target!==heroId){
        c.save();c.strokeStyle=aim.intent==='attack'?'#ffbf32':aim.intent==='beneficial'?'#35ff83':'#ff3245'
        c.lineWidth=3;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();c.restore()
      }
    }
    for(const side of b.sides)if(side.side||hit?.from!==arena.ownHero)drawHero(side)
    function draw(id:number){
      if(flying?.has(id))return
      const chain=match.aftermath?.deaths.get(id)
      const age=chain!==undefined?match.aftermath!.age-chain:death?.ids.includes(id)?death.age:m?.age??match.spells.contacts.get(id)?.age??-1
      const preview=match.play.preview?.source===id?match.play.preview.card:undefined
      const arrival=id===match.play.arriving?match.play.arrival:undefined
      if(arrival){
        const profile=arrival.unit.card.profile
        if(arrival.elapsed<0||profile?.summon?.visual!=='off')return
        if(profile.cardExit&&profile.cardExit!=='off'&&arrival.elapsed<exitDuration(arrival.variant,arrival.duration))return
      }
      if(age<0&&!arena.shown[id]&&!preview)return
      const p=field.points[id],attacking=hit?.from===id
      const pose=attacking?m?.attacker:hit?.to===id?m?.target:undefined
      const scale=p.r/173*(attacking&&m?m.attacker.scale:1)
      c.save();c.translate(pose?.x??p.x,pose?.y??p.y);c.rotate(pose?.angle??0);c.scale(scale,scale)
      const drop=drops?.get(id)
      if(drop!==undefined&&!pose&&arena.shown[id]&&age<0){
        const {height,spin,scale,tilt}=chipPose(drop)
        c.translate(-.08*173*height,-1.2*173*height)
        c.rotate(spin)
        c.scale(scale,scale*Math.cos(tilt))
      }
      const ageCreated=match.entrances.get(id)
      const spawn=ageCreated===undefined?match.aftermath?.spawn(id):ageCreated/620
      if(spawn!==undefined&&spawn<1)active=true
      if(spawn!==undefined&&spawn<1){
        const u=Math.min(1,spawn*1.5)
        c.globalAlpha*=Math.min(1,u*2)
        const scale=.35+.65*(1-(1-u)**3)+.1*Math.sin(Math.PI*u)
        c.scale(scale,scale)
      }
      const ally=arena.friendly(id)
      const effects=match.states.get(id)
      const cue=match.cries.cue
      if(spawn!==undefined&&spawn<1){
        if(!entrances.has(id))entrances.set(id,placementPaint(c,{...art.style.unit,legend:false}))
        entrances.get(id)!(spawn)
      }else if(cue?.id===id){
        if(!signal||lastCue!==cue){
          lastCue=cue
          const look=placementFor(art.style,arena.card(id))
          signalSpeed=look.placementSpeed
          signal=placementPaint(c,look)
        }
        const progress=cueProgress({start:0,loop:false},cue.age/1000,signalSpeed)
        if(progress<1){
          signal(progress)
          active=true
        }
      }
      const state=preview?'chosen':aim.state(id)??(effects.freeze||!ally||match.enemyTurn||attacking||arena.closed?'normal':
        match.readiness(id))
      const poisoned=!!(attacking?hit?.reply:hit?.to===id?hit.direct:undefined)?.poison
      const layer=actors.unit(arena,id,state,effects,t,poisoned,p.r/173,effects.windfury?windCount(match,id,attacking&&age<0):undefined,preview,burns.before(id))
      const deathAge=poisoned?age-battlePoison.death:age
      const progress=poisoned?Math.min(1,Math.max(0,(age-battlePoison.onset)/battlePoison.duration)):1
      const rise=match.aftermath?.rise(id)
      if(rise!==undefined){
        returnPortrait(layer,art.flames())(c,rise,t,id)
      }else if(!arena.shown[id]&&deathAge>=0){
        if(death?.fx?.visual==='destroy'&&death.ids.includes(id)){c.restore();return}
        const style=arena.card(id)?.profile?.deathFx?.visual??art.style.unit.deathStyle
        onDeath(id)
        if(style==='off'){c.restore();return}
        if(!deaths.has(id)){
          const separate=arena.card(id)?.recipe?.effects.some(e=>e.when==='death'&&e.steps.some(step=>!!step.fx))
          deaths.set(id,demise(layer,style,art.style.unit.reactionPower,!separate))
        }
        deaths.get(id)!(c,Math.min(1,deathAge/(poisoned?deathDefaults.duration:500)),t,id)
      }else{
        const overlay=burns.has(id)?(ctx:Pen,u:number)=>{
          if(poisoned)actors.venom(ctx,u)
          burns.paint(ctx,id,136,136*scale)
        }:poisoned?actors.venom:undefined
        const card=arena.card(id)
        const contact=match.spells.contacts.get(id)
        const loss=attacking?hit?.reply:hit?.to===id?hit.direct:contact?.hit.direct
        const impact=card&&!preview?impacts(id,card,card.profile?.reactionFx,arena.shown[id],t,loss,
          pose?m?.age:contact?.age):undefined
        active=layer(c,t,id,impact??(recipient===id?gain:undefined),progress,overlay)||!!impact||active
      }
      if(arena.shown[id]&&effects.drawMarks?.length)drawMark(c,effects.drawMarks.length)
      c.restore()
    }
    for(const id of ids)if(id!==hit?.from)draw(id)
    if(hit&&m&&flight){
      c.save()
      c.globalCompositeOperation='lighter'
      drawTrail(new CanvasPen(c),m,flight.a,hit,flight.a.r)
      c.restore()
      if(hit.from===arena.ownHero)drawHero(b.sides[1])
      else draw(hit.from)
      c.save()
      drawContact(new CanvasPen(c),m,flight.a,flight.b,hit)
      c.restore()
      // Leave both numbers at the collision while the attacker returns home.
      const anchor=(r:number,side:number)=>({x:m.point.x+side*m.nx*r,y:m.point.y+side*m.ny*r,r})
      damage(c,anchor(flight.a.r,-1),hit.counter,m.age,'strike',hit.reply)
      damage(c,anchor(flight.b.r,1),match.strike!.power,m.age,'strike',hit.direct)
      c.restore()
    }
    const frost=match.cries.frost.cast
    if(frost)drawFrost(c,frost,field.points,b.w,b.h,true)
    if(ice){
      if(ice.fx)actions.draw(c,ice.fx,field.points[ice.from],field.points[ice.to],ice.elapsed,undefined,ice)
      else drawIce(c,ice,field.points[ice.from],field.points[ice.to])
      active=true
    }
    if(shot)projectileFx(c,shot,field.points[arena.ownHero],field.points[shot.to],art)
    else if(match.casting)lightning(c,match,art)
    for(const hit of arena.tracks){
      const p=hit.pulse
      if(p?.fx&&hit.elapsed<hit.times.contact)actions.draw(c,p.fx,field.points[p.storm!.source],field.points[hit.to],hit.elapsed,undefined,hit)
    }
    for(const [id,{hit,age}] of match.spells.contacts){
      const p=hit.pulse!
      // On contact the creature layer takes over the chains. Never draw two sets.
      if(p.fx&&!(p.silence&&p.fx.visual==='silence'&&arena.shown[id]))
        actions.draw(c,p.fx,field.points[p.storm!.source],field.points[id],p.fx.ms+age,undefined,hit)
    }
    actions.flush(c)
    for(const [id,{hit,age}] of match.spells.contacts){
      damage(c,field.points[id],hit.pulse!.damage,age,hit.pulse!.frost||hit.pulse!.storm?.spell==='tempest'?'storm':'spell',hit.direct)
    }
    const sequence=match.aftermath
    if(sequence)for(const trigger of sequence.triggers){
      const {id,start,to,loss}=trigger
      const age=sequence.age-start
      if(age<0||age>=pulseDuration)continue
      const p=field.points[sequence.anchor(id)]
      if(!p)continue
      const layer=actors.unit(arena,id,'normal',match.states.get(id),t,false,p.r/173)
      c.save();c.translate(p.x,p.y);c.scale(p.r/173,p.r/173)
      const action=trigger.effect
      if(!(typeof action==='object'&&'fx' in action&&action.fx))layer.pulse?.(c,age/pulseDuration)
      c.restore()
      if(loss&&to!==undefined){
        const hero=field.points[sequence.anchor(to)]
        const multiple=sequence.triggers.some(other=>other.to===to&&other!==trigger)
        const offset=multiple?[-.67,.67,0][trigger.lane%3]:0
        damage(c,{...hero,x:hero.x+hero.r*offset,r:multiple?hero.r*.8:hero.r},0,age-impactAt,'spell',loss)
      }
    }
    return active
  }
}
