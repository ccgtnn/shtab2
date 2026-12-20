import {materialFor} from '../animation/material.ts'
import {isFrontTrait,behindPortrait} from '../scene/creature/traitAction.ts'
import {isFrost} from '../animation/frost.ts'
import {layerCache} from '../scene/creature/cache.ts'
import {surface} from '../scene/creature/render.ts'
import {deathSource,actionPainter} from '../scene/actionFx.ts'
import {prepareSound,actionSound,stopActionSound} from '../actionSound.ts'
import {pairedSpell,volley,extraStart,animationSpan,extraCue,primaryCue} from '../animation/actionTiming.ts'
import type {CardArt} from '../workshop/cardArt.ts'
import type {ActionFx,Family} from '../domain/actionFx.ts'

export function previewAction(body:HTMLElement,art:CardArt,fx:ActionFx,targets:{several:boolean,spread:boolean,destroy:boolean},group:Family,projectile:boolean){
  const {several,destroy}=targets
  const solo=group==='secret',self=solo||group==='rattle'
  const canvas=document.createElement('canvas'),button=document.createElement('button')
  const trait=(layer?:ActionFx)=>layer&&(isFrontTrait(layer.visual,layer.variant)||behindPortrait(layer.visual)||['lifesteal','rebirth'].includes(layer.visual))
  const wide=[fx,fx.extra?.effect].some(layer=>trait(layer)||layer?.visual==='strike'||layer?.visual==='freeze'&&layer.variant&&isFrost(layer.variant))
  const margin=[fx,fx.extra?.effect].some(layer=>layer?.visual==='aura'||layer?.visual==='placement')?72:wide?48:0
  canvas.width=620;canvas.height=(several?320:220)+2*margin
  button.type='button';button.textContent='▶ Показать эффект'
  body.append(canvas,button)
  const c=canvas.getContext('2d')!,a=solo?{x:310,y:110,r:86}:several?{x:310,y:244,r:65}:{x:101,y:143,r:68}
  const row=solo?[]:several?[114,310,506].map(x=>({x,y:82,r:65})):[{x:507,y:109,r:77}]
  const plan=volley(targets.spread?fx:{...fx,spread:undefined},a,self?[a]:row)
  const end=Math.max(...plan.map(x=>x.start+animationSpan(x.fx)))
  const backdrop=c.createRadialGradient(310,110,0,310,110,345)
  backdrop.addColorStop(0,'#17243c');backdrop.addColorStop(1,'#070e1d')
  const unit=art.style.unit,cache=layerCache()
  const actors=[a,...row].map((p,i)=>{
    const face=['06','12','02','13'][i]
    const target=plan.find(x=>x.to===p)
    const look={...unit,face,state:'normal',side:p===a?'ally':'enemy',hp:5,baseHP:5,attack:3,armor:0,
      rattle:false,taunt:'none',rebirth:false,poison:false,legend:false} as const
    const layer=surface(cache,art.pictures.get(face)!,look,.85)
    const victim=target&&destroy&&fx.visual==='destroy'?deathSource(layer.base,(fx.variant??unit.deathStyle)==='B'):undefined
    return {p,layer,target,victim,material:materialFor(face)}
  })
  const background=canvas.cloneNode() as HTMLCanvasElement
  const pen=background.getContext('2d')!
  pen.fillStyle=backdrop;pen.fillRect(0,0,620,canvas.height)
  const material=(p:typeof a)=>actors.find(x=>x.p===p)?.material??'flesh'
  const actions=actionPainter(art,background,undefined,p=>({legend:false,guarded:false,material:material(p)}))
  function paint(ms:number){
    c.drawImage(background,0,0)
    c.save()
    c.translate(0,margin)
    if(wide&&!several){c.translate(31,11);c.scale(.9,.9)}
    for(const x of plan){
      actions.behind(c,x.fx,x.to,ms-x.start)
      if(x.fx.extra)actions.behind(c,x.fx.extra.effect,x.to,ms-x.start-extraStart(x.fx))
    }
    for(const {p,layer,target,victim} of actors){
      if(victim&&target&&ms>=target.start)continue
      c.save();c.translate(p.x,p.y);c.scale(p.r/173,p.r/173)
      layer(c,ms/1000)
      c.restore()
    }
    for(const x of plan){
      const age=ms-x.start
      const victim=actors.find(p=>p.target===x)?.victim
      actions.draw(c,x.fx,x.from,x.to,age,victim,x)
    }
    actions.flush(c)
    for(const x of plan)if(x.fx.extra)
      actions.draw(c,x.fx.extra.effect,x.from,x.to,ms-x.start-extraStart(x.fx),undefined,x.to)
    actions.flush(c)
    c.restore()
  }
  const focus=plan.length>1&&fx.spread?plan[1]:plan[0]
  const ms=focus.fx.ms
  const sample=focus.start+(fx.visual==='bleed'?ms:fx.visual==='lifesteal'?ms*.5:fx.visual==='rebirth'?ms*.85:fx.visual==='strike'||fx.visual==='lightning'?ms+45:fx.visual==='fire'||fx.visual==='ice'||fx.visual==='freeze'?ms*.78:(ms+400)*.42)
  const extra=focus.fx.extra
  const still=extra?.effect.visual==='strike'?focus.start+extraStart(focus.fx)+extra.effect.ms+45:
    extra?.at==='impact'&&(trait(extra.effect)||extra.effect.visual==='freeze'||extra.effect.visual==='ice')?
      focus.start+ms+Math.min(300,extra.effect.ms*.55):sample
  paint(still)
  let generation=0,frame=0
  function stop(){generation++;cancelAnimationFrame(frame);if(frame)stopActionSound();frame=0}
  button.onclick=async()=>{
    stop()
    const token=generation
    await Promise.all([prepareSound(fx),fx.extra&&prepareSound(fx.extra.effect)])
    if(token!==generation||!canvas.isConnected||!canvas.getClientRects().length)return
    const start=performance.now()
    let before=-1
    function tick(now:number){
      if(token!==generation||!canvas.isConnected||!canvas.getClientRects().length)return
      const ms=Math.max(0,now-start)
      for(const x of plan){
        if(x.start===0&&x!==plan[0])continue
        const crosses=(at:number)=>before<at&&ms>=at
        if((projectile||pairedSpell(x.fx))&&crosses(x.start))actionSound(x.fx,art.style,true)
        if(crosses(x.start+primaryCue(x.fx,projectile)))actionSound(x.fx,art.style,false,false,material(x.to))
        const extra=x.fx.extra
        if(extra&&pairedSpell(extra.effect)&&crosses(x.start+extraStart(x.fx)))actionSound(extra.effect,art.style,true,true)
        if(extra&&crosses(x.start+extraStart(x.fx)+extraCue(extra.effect)))actionSound(extra.effect,art.style,false,true,material(x.to))
      }
      before=ms
      paint(ms<end?ms:still)
      if(ms<end)frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
  }
  return stop
}
