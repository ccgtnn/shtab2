import {blades} from './blades.ts'
import {playStrip} from './playStrip.ts'
import {handShelf} from '../scene/handShelf.ts'
import {UnitArmor} from '../animation/unitArmor.ts'
import {restoration} from '../scene/creature/restoration.ts'
import {freezeHistory} from '../animation/iceCrust.ts'
import {landingFrame} from '../animation/landing.ts'
import {progress} from '../animation/summon.ts'
import {spellCue} from '../animation/spellCue.ts'
import type {DeckLook} from '../shared/deckLook.ts'
import type {opponent} from './pve.ts'
import {weaponHud} from './hud.ts'
import {choiceDialog} from './choiceDialog.ts'
import {burnMarkers} from './burning.ts'
import {duelEffects} from './duelEffects.ts'
import {frostAudio} from '../frost/audio.ts'
import {healPaint} from './healPaint.ts'
import {fireAudio,mixer,pauseAudio,tokenArrival} from '../audio.ts'
import {impactAudio} from './impactAudio.ts'
import {inspection} from './inspect.ts'
import {aimLayer} from './aimLayer.ts'
import {combat} from './combat.ts'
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
  const recent=playStrip(canvas.parentElement!,match,art,!!bot)
  const clock=frameClock()
  const cue=spellCue()
  const sand=blades(match,art)
  const home=()=>match.factionFor(true)
  const effects=duelEffects(match,art.style.hero)
  const audio=impactAudio(match.arena)
  const summon=playback(art)
  const unitArmor=new UnitArmor()
  const heals=healPaint(art.style.unit)
  const layer=document.createElement('canvas'),base=document.createElement('canvas')
  const p=layer.getContext('2d')!,background=base.getContext('2d')!
  let paused=false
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
  const hand=arenaHand(canvas,art,()=>wake(),match,update,aim,summon.prepare,sand.amber)
  const syncDecision=choiceDialog(match,art,update)
  match.cries.onDestroy=id=>audio.death(id,art.style.unit,true)
  const stopFrost=frostAudio(match.cries.frost,match.cries.ice,()=>true,()=>1)
  match.spells.magic.onCue=cue=>mixer.cue(cue)
  match.fire.onCue=(shot,event)=>fireAudio.cue(shot,event,1)
  const frost=freezeHistory()
  let last=''
  let session:Match['hand']|undefined
  let previous:Device|undefined
  let actors:ReturnType<Art['portraits']>
  function redraw(b:Board,s:Options){
    recent(b)
    const profile=b.phone?'phone':'desktop'
    if(session!==match.hand){
      audio.stop();summon.stop();stopFrost();heals.clear();cue.reset(match.played)
      unitArmor.clear()
      sand.clear()
      for(const side of [0,1] as const)for(const id of match.arena.row(side))
        unitArmor.seed(id,match.states.get(id).armor??0)
    }
    if(previous!==profile||session!==match.hand){session=match.hand;actors=art.portraits(looks,b.activeTop,(id,frozen,now)=>frost(match.duel??match.hand,id,frozen,now));previous=profile}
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
    if(!match.arena.finished)handShelf(p,b.cards,b.w)
    if(b.activeTop&&match.duel&&!match.arena.finished){
      const human=match.duel.rival.hand
      human.cards.forEach((item,i)=>{
        const {x,y,width,height}=b.cards[i]
        const mini=art.handSurface(item).pricedMini(human.cost(item.card))
        p.drawImage(mini,x-width*.535,y-height*.56,width*1.07,height*1.12)
      })
    }
    for(const side of b.sides){
      const player=side.side?match.duel?.rival:match.duel?.active
      furniture(p,b,side,art,match.hand.mana,player,player&&looks[player.seat]?.back)
    }
    inspect.layout(b,actors.bottom)
    hand.layout(b,bot?.active())
    aim.layout(b)
    const fight=combat(b,match,actors,aim,art,effects,id=>audio.death(id,art.style.unit),unitArmor,sand.paint)
    const {field,play}=match
    let lastTime=clock.seconds()
    let running=false,idle=false
    function paint(t:number){
      const dt=(t-lastTime)*1000
      const passive=!match.cries.ice.shot&&!match.aftermath&&!match.strike&&!match.casting&&!play.active&&!field.moving&&
        aim.selected===undefined&&!match.motion.active&&!hand.dirty
      if(idle&&passive&&dt>0&&dt<1000/30-.6)return true
      idle=passive
      lastTime=t
      if(dt>0&&!match.decisions.pending){
        field.advance(dt)
        if(play.arrival)summon.sound(play.arrival,dt)
        play.advance(dt)
        const hit=match.strike?.hit
        const contact=hit?t+(hit.times.contact-hit.elapsed-dt)/1000:t
        const revealing=match.aftermath?.revealing
        const handSize=match.hand.cards.length
        const changed=match.advance(dt,audio.sound,audio.rattle,e=>heals.add(e,field.points,contact))
        if(!revealing&&match.aftermath?.revealing)tokenArrival()
        if(changed&&match.needsLayout||handSize!==match.hand.cards.length)update()
        audio.sync()
        audio.flush(art.style.unit)
        if(match.guards.takeCue())audio.gain(art.style.hero)
      }
      if(!bot?.active()){
        syncDecision()
        aim.syncChoice()
      }
      c.drawImage(layer,0,0)
      c.save();c.scale(dpr,dpr)
      let motion=hand.paint(dt,c)||field.moving||play.active
      weaponHud(c,b,match,art)
      const seal=cue.sample(match.played,match.arena.ownHero,home,t)
      const a=play.arrival
      const shake=a&&landingFrame(a.unit.card,progress(a))?.shake
      if(a&&shake){
        c.save()
        const offset=shake*Math.min(60,a.unit.pose.r)*b.settings.strikeShake/100
        c.translate(offset*.34,offset)
      }
      motion=fight(c,t,seal)||!!seal||match.secrets.pending||motion
      if(unitArmor.takeCue())audio.unitGain(art.style.unit)
      burnMarkers(c,match)
      for(const [id,e] of match.restorations){
        if(!match.arena.shown[id])continue
        restoration(c,field.points[id],e.amount,e.age)
        motion=true
      }
      motion=heals.draw(c,field.points,t)||motion
      if(a&&a.unit.card.profile?.summon?.visual!=='off'){
        const id=play.arriving
        summon.draw(c,a,art.faces.get(a.unit.card)!,id===undefined?undefined:()=>{
          const preview=play.preview?.source===id?play.preview.card:undefined
          const layer=actors.unit(match.arena,id,preview?'chosen':match.readiness(id),
            match.states.get(id),t,false,a.unit.pose.r/173,undefined,preview)
          layer(c,t,id)
        })
      }
      if(shake)c.restore()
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
  function connect(){
    effects.connect()
    audio.prepareGain(art.style.hero.armorVolume,art.style.unit.armorVolume)
  }
  return Object.assign(redraw,{pause,connect})
}
