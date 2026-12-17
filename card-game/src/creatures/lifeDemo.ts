import {lifeTiming} from '../animation/lifeTiming.ts'
import {restore} from '../heroes/settings.ts'
import {drawHero} from '../heroes/render.ts'
import {lifeFlow} from '../scene/creature/lifeFlow.ts'
import {places} from '../scene/creature/marks.ts'
import {smallBoost} from '../scene/creature/flow.ts'
import {stolenHealth} from '../domain/lifesteal.ts'
import type {Settings} from './settings.ts'
import type {Cue} from '../animation/abilityCue.ts'

type Token={s:Settings,x:number,y:number,scale:number}
export function lifePreview(c:CanvasRenderingContext2D,item:Token,image:HTMLImageElement,cue:Cue,w:number,h:number){
  const {s}=item
  const tall=h>w*.86
  const r=Math.min(tall?h*.18:h*.28,tall?w*.29:w*.165)
  item.scale=Math.min(item.scale,r/143)
  item.x=tall?w*.5:w*.255
  item.y=tall?h*.25:h*.5
  const boost=Math.min(1.3,smallBoost(item.scale))
  const mark=places({...s,poisonSize:s.poisonSize*boost,rattleSize:s.rattleSize*boost,
    rebirthSize:s.rebirthSize*boost,lifestealSize:s.lifestealSize*boost}).find(p=>p.key==='lifesteal')!
  const from={x:item.x+mark.x*item.scale,y:item.y+mark.y*item.scale,r:mark.r*item.scale}
  const to={x:tall?w*.5:w*.76,y:tall?h*.77:h*.5,r}
  const amount=Math.min(30-17,stolenHealth(30,s.attack))
  function hero(hp:number){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=420
    const pen=canvas.getContext('2d')!
    pen.translate(210,210)
    drawHero(pen,image,{...restore(null),hp,baseHP:30,armor:0,attack:0,ally:true,secrets:0,mini:0,quest:false,bleed:false})
    return canvas
  }
  const before=hero(17),after=hero(17+amount)
  return (now:number)=>{
    const time=(now-cue.start)*s.lifeSpeed/100
    const t=(cue.loop?time%2.2:time)-.28
    const size=r*2.8
    c.drawImage(t<lifeTiming.arrival?before:after,to.x-size/2,to.y-size/2,size,size)
    lifeFlow(c,from,to,amount,t*100/s.lifeSpeed,s)
    return cue.loop||t<lifeTiming.end
  }
}
