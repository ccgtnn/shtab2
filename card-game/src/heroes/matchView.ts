import type {Pose,Scenario,Sample} from '../animation/heroMatch.ts'
import {cutFrame,type Fragments} from '../scene/matchDeath.ts'
import {paintMoment} from '../scene/matchEffects.ts'
import {stateLayer} from '../scene/states/index.ts'
import {drawHero,heroSurface} from './render.ts'
import type {Settings} from './settings.ts'
import {opposite} from './changeControls.ts'

function buffer(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=896
  return canvas
}

// Keep the frame and portrait together during destruction. States and badges
// are available on the live layer only, so no marks can survive a death.
function surface(){
  const live=buffer(),base=buffer(),draw=heroSurface(live)
  return (image:HTMLImageElement,s:Settings,dying:boolean,now:number)=>{
    let fragments:Fragments|undefined
    const art={base,live,fragments:()=>fragments??=cutFrame(base,s.death==='B')}
    const c=base.getContext('2d')!
    c.setTransform(2,0,0,2,448,448)
    c.clearRect(-224,-224,448,448)
    drawHero(c,image,s,undefined,undefined,true)
    const view=dying?{...s,hp:0,critical:false}:s
    const cloak=view.cloak?{level:()=>1,frame:()=>undefined}:undefined
    const {paint}=draw(image,view,stateLayer(view,{},now),undefined,cloak)
    return (target:CanvasRenderingContext2D,y:number,pose:Pose,phase:number,seconds:number)=>{
      if(pose.effect==='gone')return false
      const animated=(pose.effect!=='death'||pose.t<.2)&&paint?.(phase,seconds)
      target.save()
      target.translate(224,y)
      paintMoment(target,art,pose,s)
      target.restore()
      return !!animated
    }
  }
}

export function matchView(stage:HTMLElement){
  const canvas=document.createElement('canvas')
  const c=canvas.getContext('2d')!
  const bottom=surface(),top=surface()
  return (s:Settings,images:Map<string,HTMLImageElement>,solo:boolean,action:Scenario|undefined,now:number)=>{
    const h=solo?448:896
    if(canvas.height!==2*h){
      canvas.width=896
      canvas.height=2*h
    }
    canvas.setAttribute('aria-label',solo?'Герой крупным планом':'Противник сверху, союзник снизу')
    canvas.style.width=Math.max(1,Math.min(stage.clientWidth-12,(stage.clientHeight-10)*448/h,600))+'px'
    stage.replaceChildren(canvas)
    const ally=bottom(images.get(s.face)!,{...s,ally:solo?s.ally:true},
      action==='loss'||action==='draw'||action==='death',now)
    const enemy=solo?undefined:top(images.get(opposite(s.face))!,{...s,ally:false},
      action==='win'||action==='draw',now)
    return (sample:Sample,phase:number,seconds:number)=>{
      c.setTransform(2,0,0,2,0,0)
      c.clearRect(0,0,448,h)
      const a=ally(c,h-224,sample.ally,phase,seconds)
      const b=enemy?.(c,224,sample.enemy,phase,seconds)
      const pose=sample.ally.effect==='idle'||sample.ally.effect==='gone'?sample.enemy:sample.ally
      const dim=s.matchDim*.007*Math.sin(Math.PI*pose.t)
      stage.style.backgroundColor=dim>0?'rgba(0,0,0,'+dim+')':''
      return a||!!b||sample.running
    }
  }
}
