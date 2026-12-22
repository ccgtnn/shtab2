import type {blades} from './blades.ts'
import {secretColor} from './secretTarget.ts'
import type {UnitArmor} from '../animation/unitArmor.ts'
import {spellWard,wardKind} from '../scene/creature/ward.ts'
import {shieldContact} from '../animation/shieldImpact.ts'
import {squall} from '../scene/snowSquall.ts'
import {meteorGround} from './meteor.ts'
import {rattleCue} from './rattleCue.ts'
import {landingFrame,recoil} from '../animation/landing.ts'
import {progress} from '../animation/summon.ts'
import type {Seal} from '../animation/spellCue.ts'
import {paintSigil,spellBehind} from './sigilPaint.ts'
import {fatalEffect} from '../animation/fatalEffect.ts'
import {strikeWake,strikeWave} from './strikePaint.ts'
import type {duelEffects} from './duelEffects.ts'
import {auraUnderlay} from './auraPaint.ts'
import {scenario,type Frame} from '../animation/reaction.ts'
import {reactionLight,reactionBadges} from '../scene/reaction.ts'
import {drawFrost} from '../scene/frost.ts'
import {drawIce} from '../scene/ice.ts'
import {cueProgress} from '../animation/abilityCue.ts'
import {placementFor} from './appearance.ts'
import {placementPaint} from '../scene/creature/placement.ts'
import {windCount} from './wind.ts'
import {returnPortrait} from '../scene/creature/rebirth.ts'
import {impactAt,pulseDuration} from './aftermath.ts'
import {battlePoison} from '../animation/poison.ts'
import {deathDefaults} from '../animation/death.ts'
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
import {damage} from './impactBadge.ts'

type Pen=CanvasRenderingContext2D
function drawReticle(c:Pen){
  c.save()
  c.translate(98,-100)
  c.lineCap='round'
  c.beginPath()
  c.arc(0,0,37,0,Math.PI*2)
  for(let i=0;i<4;i++){
    c.moveTo(22,0);c.lineTo(53,0)
    c.rotate(Math.PI/2)
  }
  c.strokeStyle='#271504'
  c.lineWidth=15;c.stroke()
  c.strokeStyle='#ffda61'
  c.lineWidth=8;c.stroke()
  c.beginPath();c.arc(0,0,9,0,Math.PI*2)
  c.fillStyle='#fff1a1';c.fill()
  c.restore()
}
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

function gainFrame(match:Match):Frame|undefined{
  const e=match.cries.gain
  if(!e||!match.arena.shown[e.to])return
  const {arena,states}=match
  const plan=scenario({reaction:e.kind,amount:e.amount,hitStyle:'A',reactionSpeed:100,
    hp:arena.shown[e.to]-(e.kind==='heal'?e.amount:0),maxHP:arena.maxHealth(e.to),
    attack:arena.power(e.to)-(e.kind==='buff'?e.amount:0),armor:states.get(e.to).armor??0})
  return {...plan,stats:plan.after,age:e.age,running:true,contact:false}
}

export function combat(b:Board,match:Match,actors:ReturnType<Art['portraits']>,aim:ReturnType<typeof targeting>,art:Art,effects:ReturnType<typeof duelEffects>,onDeath:(id:number)=>void,armor:UnitArmor,abilities:ReturnType<typeof blades>){
  const {arena,field}=match
  let flight:ReturnType<typeof trajectory>|undefined
  let signal:ReturnType<typeof placementPaint>|undefined,signalId:number|undefined,signalSpeed=100
  const entrances=new Map<number,ReturnType<typeof placementPaint>>()
  const deaths=new Map<number,ReturnType<typeof demise>>()
  const ids=[...match.ids(1),...match.ids(0)]
  const underlay=auraUnderlay(b,art)
  return (c:Pen,t:number,seal?:Seal)=>{
    const hit=match.strike?.hit
    if(match.strike&&flight?.hit!==hit)flight=trajectory(match.strike,field.points,arena,b)
    const m=hit&&flight?.sample()
    const barrierAt=(id:number)=>shieldContact(id,field.points[id],hit,m,match.spells.contacts.get(id),'barrier')
    if(m&&flight){
      c.save()
      c.translate(m.dx*m.shake,m.dy*m.shake)
    }
    const arrival=match.play.arrival
    const land=arrival&&landingFrame(arrival.unit.card,progress(arrival))
    const shot=match.shot
    const frost=match.cries.frost.cast
    if(frost?.variant==='wave'){
      const a=typeof frost.from==='number'?field.points[frost.from]:frost.from
      squall(c,frost,a,frost.targets.map(id=>field.points[id]),true)
    }
    if(shot?.kind==='meteor')meteorGround(c,shot,field.points[shot.to])
    if(match.casting)storm(c,match,b,art)
    const gain=gainFrame(match),recipient=match.cries.gain?.to
    const death=match.cries.death
    if(!match.casting&&!hit&&!death&&!match.aftermath)deaths.clear()
    let active=!!gain||!!death||!!match.aftermath||match.casting||!!hit||aim.selected!==undefined
    for(const id of ids){
      const state=match.states.get(id)
      if(!arena.shown[id]||(!state.aura&&!state.auras?.length)||id===match.play.arriving)continue
      const p=field.points[id],pose=id===hit?.from?m?.attacker:id===hit?.to?m?.target:undefined
      underlay(c,id,t,p,pose,!!arena.card(id)?.legend,!!state.taunt)
      active=true
    }
    const scene=effects.frame(t)
    if(scene?.running)active=true
    function drawHero(side:Board['sides'][number]){
      const enemy=side.side===1
      const pivot=enemy&&hit?.to===arena.enemyHero?m?.target:!enemy&&hit?.from===arena.ownHero?m?.attacker:side
      const r=b.hero,x=pivot?.x??side.x,y=pivot?.y??side.y
      const heroId=enemy?arena.enemyHero:arena.ownHero
      const state=match.states.get(heroId)
      const player=enemy?match.duel?.rival:match.duel?.active
      const quest=match.quests.get(heroId)
      const pose=enemy?scene?.enemy:scene?.ally
      const guard=(!pose||pose.effect==='idle')&&state.armor?match.guards.get(heroId):undefined
      const portrait=actors.hero(Number(side.top),arena.shown[heroId],arena.baseHP[heroId],state.armor??0,state.freeze,player,arena.power(heroId),match.secrets.cards(heroId).map(secretColor),quest?.progress,quest?.rule.amount,!!guard)
      if(!enemy&&match.canAttack(heroId)){
        c.save()
        c.strokeStyle=aim.selected===heroId?'#ffca57':'#69ffab'
        c.shadowBlur=9;c.shadowColor=c.strokeStyle;c.lineWidth=2
        c.beginPath();c.arc(x,y,r*1.02,0,Math.PI*2);c.stroke();c.restore()
      }
      if(seal&&!enemy&&!hit)spellBehind(c,seal,x,y,r,side.top)
      if(!side.top){
        const bottom=actors.bottom
        bottom.x=x;bottom.y=y;bottom.r=r
        bottom.slots=pose&&pose.effect!=='idle'?[]:portrait.slots
      }
      effects.hero(c,portrait.canvas,x,y,r,pose)
      if(seal&&!enemy&&!hit)paintSigil(c,seal,x,y,r,side.top)
      if(state.barrier||state.damageGuard){
        actors.immunity?.(c,x,y-r*.05,r,t,barrierAt(heroId))
        active=true
      }
      if(guard){
        active=true
        actors.shield(c,Number(side.top),x,y,r,guard)
      }
      const badge=recipient===heroId?gain:undefined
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
    function draw(id:number){
      const chain=match.aftermath?.deaths.get(id)
      const age=chain!==undefined?match.aftermath!.age-chain:death?.ids.includes(id)?death.age:m?.age??match.spells.contacts.get(id)?.age??-1
      const preview=match.play.preview?.source===id?match.play.preview.card:undefined
      if((id===match.play.arriving&&match.play.arrival?.unit.card.profile?.summon?.visual!=='off')||(age<0&&!arena.shown[id]&&!preview))return
      const p=field.points[id],attacking=hit?.from===id
      const pose=attacking?m?.attacker:hit?.to===id?m?.target:undefined
      const scale=p.r/173*(attacking&&m?m.attacker.scale:1)
      c.save();c.translate(pose?.x??p.x,pose?.y??p.y);c.rotate(pose?.angle??0);c.scale(scale,scale)
      if(land?.kick&&arrival&&!pose&&arena.friendly(id)){
        const dx=(p.x-arrival.unit.pose.x)/Math.max(1,p.r)
        const shift=recoil(land,dx)
        c.translate(173*shift,-45*Math.abs(shift));c.rotate(shift*.47)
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
        if(!signal||signalId!==id){
          signalId=id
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
      const layer=actors.unit(arena,id,state,effects,t,poisoned,p.r/173,effects.windfury?windCount(match,id,attacking&&age<0):undefined,preview,
        shieldContact(id,p,hit,m,match.spells.contacts.get(id)))
      const deathAge=poisoned?age-battlePoison.death:age
      const progress=poisoned?Math.min(1,Math.max(0,(age-battlePoison.onset)/battlePoison.duration)):1
      const rise=match.aftermath?.rise(id)
      if(rise!==undefined){
        returnPortrait(layer,art.flames())(c,rise,t,id)
      }else if(!arena.shown[id]&&deathAge>=0){
        const override=arena.card(id)?.profile?.deathFx?.visual
        const style=override??art.style.unit.deathStyle
        onDeath(id)
        if(style==='off'){c.restore();return}
        if(!deaths.has(id)){
          const pulse=match.spells.contacts.get(id)?.hit.pulse
          const effect=fatalEffect(override,style,poisoned,pulse)
          deaths.set(id,demise(layer,style,art.style.unit.reactionPower,effect))
        }
        deaths.get(id)!(c,Math.min(1,deathAge/(poisoned?deathDefaults.duration:500)),t,id)
      }else active=layer(c,t,id,recipient===id?gain:undefined,progress,poisoned?actors.venom:undefined,
        effects.barrier?barrierAt(id):undefined,preview?undefined:armor.sample(id,effects.armor??0,t))||active
      const ward=arena.shown[id]?wardKind(effects):undefined
      if(ward){spellWard(c,ward,t);active=true}
      if(arena.shown[id]&&effects.marked)drawReticle(c)
      if(arena.shown[id]&&effects.drawMarks?.length)drawMark(c,effects.drawMarks.length)
      c.restore()
    }
    for(const id of ids)if(id!==hit?.from)draw(id)
    for(const side of b.sides)if(side.side||hit?.from!==arena.ownHero)drawHero(side)
    if(hit&&m&&flight){
      c.save()
      c.globalCompositeOperation='lighter'
      strikeWake(c,flight,m)
      drawTrail(new CanvasPen(c),m,flight.a,hit,flight.a.r)
      c.restore()
      if(hit.from===arena.ownHero)drawHero(b.sides[1])
      else draw(hit.from)
      c.save()
      if(!hit.direct?.block){
        strikeWave(c,flight,m)
        drawContact(new CanvasPen(c),m,flight.a,flight.b,hit)
      }
      c.restore()
      // Leave both numbers at the collision while the attacker returns home.
      const anchor=(r:number,side:number)=>({x:m.point.x+side*m.nx*r,y:m.point.y+side*m.ny*r,r})
      damage(c,anchor(flight.a.r,-1),hit.counter,m.age,'strike',hit.reply)
      damage(c,anchor(flight.b.r,1),match.strike!.power,m.age,'strike',hit.direct)
      c.restore()
    }
    if(frost)drawFrost(c,frost,field.points,b.w,b.h)
    const ice=match.cries.ice.shot
    if(ice){
      drawIce(c,ice,field.points[ice.from],field.points[ice.to])
      active=true
    }
    if(shot)projectileFx(c,shot,field.points[arena.ownHero],field.points[shot.to],art)
    else if(match.casting)lightning(c,match,art,abilities.replaced)
    if(abilities.paint(c,t))active=true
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
      rattleCue(c,b,match,sequence,trigger,p)
      const layer=actors.unit(arena,id,'normal',match.states.get(id),t,false,p.r/173)
      c.save();c.translate(p.x,p.y);c.scale(p.r/173,p.r/173)
      layer.pulse?.(c,age/pulseDuration)
      c.restore()
      if(loss&&to!==undefined){
        const hero=field.points[sequence.anchor(to)]
        const multiple=sequence.triggers.some(other=>other.to===to&&other!==trigger)
        const offset=multiple?[-.67,.67,0][trigger.lane%3]:0
        damage(c,{...hero,x:hero.x+hero.r*offset,r:multiple?hero.r*.8:hero.r},0,age-impactAt,'rattle',loss)
      }
    }
    return active
  }
}
