import {heroFace} from '../shared/heroFace.ts'
import type {Kind} from '../animation/heroChange.ts'
import {materialFor} from '../animation/material.ts'
import {preset} from '../domain/actionFx.ts'
import {pairedSpell,extraStart,extraCue,primaryCue} from '../animation/actionTiming.ts'
import type {ActionFx} from '../domain/actionFx.ts'
import {deathSource,actionPainter} from '../scene/actionFx.ts'
import {actionSound,stopActionSound} from '../actionSound.ts'
import {deckFlights} from './deckFlights.ts'
import {cardExits} from './cardExits.ts'
import {unitDrop} from '../animation/cardSummon.ts'
import {PlayTrack} from '../animation/playFx.ts'
import {advancePlay,drawPlay} from '../scene/playFx.ts'
import type {DeckLook} from '../shared/deckLook.ts'
import type {opponent} from './pve.ts'
import {weaponHud} from './hud.ts'
import {choiceDialog} from './choiceDialog.ts'
import {burnPaint} from './burnPaint.ts'
import {duelEffects} from './duelEffects.ts'
import {frostAudio} from '../frost/audio.ts'
import {healPaint} from './healPaint.ts'
import {fireAudio,prepareFire,mixer,pauseAudio,silence,tokenArrival} from '../audio.ts'
import {impactAudio} from './impactAudio.ts'
import {inspection} from './inspect.ts'
import {aimLayer} from './aimLayer.ts'
import {combat,damage} from './combat.ts'
import {targeting} from './targeting.ts'
import type {Match} from './match.ts'
import {drawCarry,drawGap} from '../summon/scene.ts'
import {playback} from '../summon/cardPlayback.ts'
import {arenaHand} from './hand.ts'
import {frameClock} from '../heroes/timeline.ts'
import {table} from './table.ts'
import {furniture,rivalHand,emblem} from './hud.ts'
import type {Art} from './assets.ts'
import type {Board,Options,Device} from './layout.ts'

export function view(canvas:HTMLCanvasElement,art:Art,match:Match,update:()=>void,looks:readonly DeckLook[]=[],bot?:ReturnType<typeof opponent>){
  const c=canvas.getContext('2d')!
  const clock=frameClock()
  let paused=false
  const effects=duelEffects(match,art.style.hero,()=>paused)
  const audio=impactAudio(match.arena,art.style)
  const summon=playback(art)
  const burns=burnPaint(match,art)
  const heals=healPaint(art.style.unit)
  const layer=document.createElement('canvas'),base=document.createElement('canvas')
  match.strikeProfile=variant=>art.style.strike({...preset('strike'),variant}).params
  function body(id:number){
    const card=match.arena.card(id)
    return card?materialFor(card.art,card.material):'flesh'
  }
  const actions=actionPainter(art,layer,target=>target===match.field.points[match.arena.ownHero]||
    target===match.field.points[match.arena.enemyHero],target=>{
    const id=match.field.points.indexOf(target)
    if(id<0||match.arena.hero(id))return {legend:false,guarded:false}
    const card=match.arena.card(id)
    const legend=card?art.artwork.get(card)?.legend??!!(card.legend||card.profile?.gold):id%match.arena.count===1
    return {legend,material:body(id),guarded:!!match.states.get(id).taunt,returning:match.aftermath?.rise(id)!==undefined}
  })
  const p=layer.getContext('2d')!,background=base.getContext('2d')!
  let wake=()=>{},resume=()=>{}
  function pause(flag:boolean){
    if(paused===flag)return
    paused=flag
    pauseAudio(flag)
    if(paused)clock([],100)
    else resume()
  }
  const aim=targeting(canvas,match,()=>wake(),update)
  const inspect=inspection(canvas,match,art)
  const guide=aimLayer(canvas,aim)
  const hand=arenaHand(canvas,art,()=>wake(),match,update,aim,summon.prepare)
  const syncDecision=choiceDialog(match,art,update)
  const tracks:{owner:number,unit?:number,target?:number,enemy:number,pairedDrop:boolean,track:PlayTrack,image:HTMLImageElement}[]=[]
  // Hero IDs stay stable across turns. A short bot turn may end before the second layer.
  function effectScope(source:number,to:number){
    return source===to&&match.arena.hero(to)&&match.duel?match.duel:match.hand
  }
  let abilityEffects:{scope:ReturnType<typeof effectScope>,fx:ActionFx,source:number,to:number,elapsed:number,extra?:boolean,quiet?:boolean,victim?:ReturnType<typeof deathSource>,anchor?:import('../scene/aim.ts').Circle}[]=[]
  function second(fx:ActionFx,source:number,to:number,quiet=false,delay=0){
    if(!fx.extra)return
    const anchor=match.field.points[to]
    abilityEffects.push({scope:effectScope(source,to),fx:fx.extra.effect,source,to,elapsed:-delay,extra:true,quiet,anchor:anchor&&{...anchor}})
  }
  function impactCue(hit:import('../animation/arena.ts').Hit,at:boolean){
    audio.sound(hit,at)
    const p=hit.pulse
    if(at&&p?.fx?.extra?.at==='impact'&&p.storm)second(p.fx,p.storm.source,hit.to,!!p.index&&!p.fx.spread)
  }
  match.arena.onAbility=(fx,source,to,quiet,destroy)=>{
    const point=match.field.points[to]
    let victim:ReturnType<typeof deathSource>|undefined
    if(destroy&&fx.visual==='destroy'&&point){
      const layer=actors.unit(match.arena,to,'normal',match.states.get(to),clock.seconds(),false,point.r/173)
      victim=deathSource(layer.base,(fx.variant??art.style.unit.deathStyle)==='B')
    }
    second(fx,source,to,quiet,extraStart(fx))
    abilityEffects.push({scope:effectScope(source,to),fx,source,to,elapsed:0,quiet,victim,anchor:point&&{...point}})
    if(!quiet&&!primaryCue(fx))actionSound(fx,art.style)
  }
  const flights=deckFlights(match,art)
  const exits=cardExits(match,art,looks)
  const drops=new Map<number,number>()
  match.plays.onPublicPlay=({owner,card,unit},target)=>{
    const sequence=card.profile?.playFx
    if(!sequence)return
    const steps=sequence.slice()
    const arrival=match.play.arrival
    const pairedDrop=unit!==undefined&&unitDrop(steps[0])&&arrival?.variant==='G'
    if(pairedDrop){
      // The summon already carries the portrait. Keep later steps on the original clock.
      const first=steps[0]
      const paired=card.profile?.summon?.visual==='G'&&card.profile.summon.sound!=='off'
      steps[0]={...first,ms:arrival.duration,motion:'off',sound:paired&&first.sound==='knock'?'off':first.sound}
    }
    tracks.push({owner,unit,target,pairedDrop,enemy:match.arena.enemyHero,
      track:new PlayTrack(steps),image:art.thumbnail(card.art)})
  }
  match.cries.onDestroy=id=>audio.death(id,art.style.unit,true,!!match.cries.death?.fx)
  const stopFrost=frostAudio(match.cries.frost,match.cries.ice,()=>true,()=>1)
  match.spells.magic.onCue=cue=>mixer.cue(cue)
  match.fire.onCue=(shot,event)=>fireAudio.cue(shot,event,1)
  let last=''
  let session:Match['hand']|undefined
  match.arena.onAbilityLaunch=(fx,source,to,quiet)=>{
    if(!quiet)actionSound(fx,art.style,true)
    if(fx.extra?.at==='start')second(fx,source,to,quiet)
  }
  const launchIce=match.cries.ice.onLaunch
  match.cries.ice.onLaunch=shot=>{
    if(shot.fx)match.arena.onAbilityLaunch?.(shot.fx,shot.from,shot.to,false)
    else launchIce?.(shot)
  }
  const contactIce=match.cries.ice.onContact
  match.cries.ice.onContact=id=>{
    const fx=match.cries.ice.shot?.fx
    if(fx){
      actionSound(fx,art.style,false,false,body(id))
      if(fx.extra?.at==='impact')second(fx,match.cries.ice.shot!.from,id)
    }
    else contactIce?.(id)
  }
  let previous:Device|undefined
  let actors:ReturnType<Art['portraits']>
  function clearEffects(immediate=false){
    audio.stop(immediate)
    summon.stop()
    stopFrost()
    heals.clear()
    exits.clear()
    tracks.length=0
    // Fatigue can reveal a secret in the new hand before its first redraw.
    abilityEffects=immediate?[]:abilityEffects.filter(x=>x.scope===match.hand||x.scope===match.duel)
  }
  function leave(){
    pause(true)
    resume=wake=()=>{}
    effects.changes.sync()
    effects.stop()
    clearEffects(true)
    stopActionSound()
    silence()
    session=undefined
  }
  function redraw(b:Board,s:Options){
    const profile=b.phone?'phone':'desktop'
    effects.changes.sync(match.duel??match.hand)
    if(session!==match.hand)clearEffects()
    if(previous!==profile||session!==match.hand){session=match.hand;actors=art.portraits(looks,b.activeTop);previous=profile}
    const dpr=Math.min(2,devicePixelRatio)
    const key=[b.w,b.h,dpr,b.mid].join('/')
    if(key!==last){
      for(const surface of [canvas,layer,base]){
        const w=Math.round(b.w*dpr),h=Math.round(b.h*dpr)
        if(surface.width!==w)surface.width=w
        if(surface.height!==h)surface.height=h
      }
      background.setTransform(dpr,0,0,dpr,0,0)
      table(background,b)
      last=key
    }
    p.setTransform(dpr,0,0,dpr,0,0)
    p.drawImage(base,0,0,b.w,b.h)
    emblem(p,b)
    const upper=b.activeTop?match.duel?.active:match.duel?.rival
    rivalHand(p,b,upper?.hand.cards.length??s.back,upper&&looks[upper.seat]?.back)
    if(b.activeTop&&match.duel&&!match.arena.finished){
      const human=match.duel.rival.hand
      const bonus=match.spellPowerFor(1)
      human.cards.forEach((item,i)=>{
        const {x,y,width,height}=b.cards[i]
        const mini=art.handSurface(item).pricedMini(human.cost(item.card),bonus)
        p.drawImage(mini,x-width*.535,y-height*.56,width*1.07,height*1.12)
      })
    }
    for(const side of b.sides){
      const player=side.side?match.duel?.rival:match.duel?.active
      furniture(p,b,side,art,match.hand.mana,player,player&&looks[player.seat]?.back)
    }
    inspect.layout(b)
    hand.layout(b,bot?.active())
    aim.layout(b)
    const fight=combat(b,match,actors,aim,art,effects,burns,actions,id=>audio.death(id,art.style.unit))
    const {field,play}=match
    let lastTime=clock.seconds()
    let running=false,idle=false
    function paint(t:number){
      // A turn can change between the last layout and its queued animation frame.
      if(bot&&b.activeTop!==bot.active()){update();return false}
      const dt=(t-lastTime)*1000
      const passive=!effects.changes.running&&!burns.active&&!abilityEffects.length&&!flights.active&&!exits.active&&!tracks.length&&!match.cries.ice.shot&&!match.aftermath&&!match.strike&&!match.casting&&!play.active&&!field.moving&&
        aim.selected===undefined&&!match.motion.active&&!hand.dirty
      if(idle&&passive&&dt>0&&dt<1000/30-.6)return true
      idle=passive
      lastTime=t
      const entering=play.arriving,arrival=play.arrival
      const elapsed=Math.max(0,arrival?.elapsed??0)
      if(dt>0&&!match.decisions.pending){
        field.advance(dt)
        if(play.arrival)summon.sound(play.arrival,dt)
        play.advance(dt)
        const hit=match.strike?.hit
        const contact=hit?t+(hit.times.contact-hit.elapsed-dt)/1000:t
        const revealing=match.aftermath?.revealing
        const handSize=match.hand.cards.length
        const changed=match.advance(dt,impactCue,audio.rattle,e=>heals.add(e,field.points,contact))
        if(!revealing&&match.aftermath?.revealing)tokenArrival()
        if(changed&&match.needsLayout||handSize!==match.hand.cards.length)update()
        audio.sync()
        audio.flush(art.style.unit)
        if(match.guards.takeCue()&&!abilityEffects.some(x=>!x.elapsed&&match.arena.hero(x.to)&&x.fx.sound==='shield'))audio.gain(art.style.hero)
      }
      if(!bot?.active()){
        syncDecision()
        aim.syncChoice()
      }
      c.drawImage(layer,0,0)
      c.save();c.scale(dpr,dpr)
      let motion=hand.paint(dt)||field.moving||play.active
      weaponHud(c,b,match,art)
      drops.clear()
      const phases=tracks.map(({track,unit,pairedDrop})=>{
        // Follow the portrait clock through the adjustable card hold and exit.
        const delta=pairedDrop&&unit===entering&&arrival?arrival.elapsed-elapsed:dt
        const phase=advancePlay(track,delta)
        if(unit!==undefined&&phase&&unitDrop(phase.step)){
          drops.set(unit,phase.progress)
        }
        return phase
      })
      flights.advance(match.decisions.pending?0:dt)
      const burnDt=paused||match.decisions.pending?0:Math.max(0,dt)
      burns.begin(burnDt)
      for(const x of abilityEffects)actions.behind(c,x.fx,field.points[x.to]??x.anchor,x.elapsed)
      motion=fight(c,t,drops,flights.ids)||motion
      motion=flights.paint(c,b,t,actors)||motion
      for(let i=abilityEffects.length-1;i>=0;i--){
        const x=abilityEffects[i]
        const target=x.victim?x.anchor:field.points[x.to]??x.anchor
        if(target)actions.draw(c,x.fx,field.points[x.source]??target,target,x.elapsed,x.victim,x)
        if(!match.decisions.pending){
          const before=x.elapsed
          x.elapsed+=dt
          if(!x.quiet&&before<=0&&x.elapsed>0&&pairedSpell(x.fx))actionSound(x.fx,art.style,true,x.extra)
          const cue=x.extra?extraCue(x.fx):primaryCue(x.fx)
          if((x.extra||cue)&&!x.quiet&&before<=cue&&x.elapsed>cue)actionSound(x.fx,art.style,false,x.extra,body(x.to))
        }
        if(x.elapsed>=x.fx.ms+400)abilityEffects.splice(i,1)
        motion=true
      }
      actions.flush(c)
      motion=burns.finish(c,burnDt,(p,age,hit)=>damage(c,p,0,age,'strike',hit.loss))||motion
      motion=heals.draw(c,field.points,t)||motion
      for(let i=tracks.length-1;i>=0;i--){
        const {owner,unit,target,enemy,image}=tracks[i]
        if(unit!==undefined&&unitDrop(phases[i]?.step)){motion=true;continue}
        const points=field.points
        const places={hero:points[owner],enemy:points[enemy],unit:points[unit??-1],target:points[target??-1]}
        if(drawPlay(c,phases[i],places,image))motion=true
        else tracks.splice(i,1)
      }
      const a=play.arrival
      if(a){
        const id=play.arriving!
        summon.draw(c,a,art.faces.get(a.unit.card)!,()=>{
          const preview=play.preview?.card
          const effects=match.states.get(id)
          const state=preview?'chosen':match.enemyTurn||effects.freeze?'normal':match.readiness(id)
          const layer=actors.unit(match.arena,id,state,effects,t,false,a.unit.pose.r/173,undefined,preview)
          layer(c,t,id)
        })
      }
      motion=exits.paint(b,dt)||motion
      drawCarry(c,play,art)
      drawGap(c,play,art,play.clock)
      c.restore()
      inspect.sync()
      guide(t,dt,dpr)
      if(!paused&&bot?.tick(dt,b))motion=true
      running=motion
      return motion
    }
    resume=()=>{running=true;clock([paint],100)}
    wake=()=>{if(!paused&&!running)resume()}
    paint(clock.seconds())
    if(!paused)resume()
  }
  function replaceHero(seat:0|1,face:string,kind?:Kind){
    const player=match.duel?.players[seat]
    if(!art.heroImages.has(face)||match.arena.finished)return false
    const ok=effects.changes.replace(seat,heroFace(player,seat),face,clock.seconds(),art.style.heroChange(previous==='phone'),kind)
    if(ok)wake()
    return ok
  }
  return Object.assign(redraw,{pause,leave,replaceHero,connect(){effects.connect();void prepareFire()}})
}
