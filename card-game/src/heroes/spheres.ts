import {colors} from '../workshop/render.ts'
import {metal,steel} from '../scene/statPaint.ts'
import type {Settings,Faction} from './settings.ts'

// One high-resolution stamp per finish and faction, independent of slot and size.
const cache=new Map<string,HTMLCanvasElement>()
export function sphere(style:Settings['sphere'],faction:Faction,ink?:string){
  const key=style+(ink??faction)
  const cached=cache.get(key)
  if(cached)return cached
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=208
  const c=canvas.getContext('2d')!
  c.setTransform(4,0,0,4,104,104)
  const color=ink??colors[faction]
  function disc(r:number,fill:string|CanvasGradient){
    c.beginPath()
    c.arc(0,0,r,0,2*Math.PI)
    c.fillStyle=fill
    c.fill()
  }
  if(style==='A'){
    disc(25,metal(c,26,steel))
    c.strokeStyle='#101222'
    c.lineWidth=2
    c.stroke()
    const tones={
      'Фиолетовый':['#7854cd','#352365','#171438'],
      'Бирюзовый':['#36b9bc','#105255','#092333'],
      'Багровый':['#db4262','#841634','#340e22'],
    }
    disc(22,metal(c,26,ink?[ink,'#111A2D',ink]:tones[faction]))
    c.setLineDash([5,4])
    c.strokeStyle='#b3dfff'
    c.beginPath()
    c.arc(0,0,19,0,Math.PI*2)
    c.stroke()
    c.font='bold 36px Georgia, serif'
    c.textAlign='center'
    c.fillStyle='#f3faff'
    c.fillText('?',0,12)
  }else{
    const magic=style==='C'
    const r=magic?23:24.5
    disc(26,'#090e1d')
    disc(25.5,magic?metal(c,26,['#fff8d3','#977143','#352535','#ffe4a3']):color)
    const glass=c.createRadialGradient(2,6,1,0,0,r)
    glass.addColorStop(0,'#060925')
    glass.addColorStop(.52,color+'61')
    glass.addColorStop(.83,color+'d9')
    glass.addColorStop(1,'#080b23')
    disc(r,'#080e28')
    if(!magic){
      c.globalCompositeOperation='destination-out'
      disc(r,'#0008')
      c.globalCompositeOperation='source-over'
    }
    disc(r,glass)
    c.save()
    c.clip()
    c.globalCompositeOperation='screen'
    if(magic){
      for(const sign of [-1,1]){
        const fog=c.createRadialGradient(15*sign,-8*sign,0,15*sign,-8*sign,19)
        fog.addColorStop(0,color)
        fog.addColorStop(1,color+'00')
        c.fillStyle=fog
        c.fillRect(-26,-26,52,52)
      }
      c.shadowColor=color
      c.shadowBlur=16
      c.strokeStyle=color
      c.lineWidth=2
      c.beginPath()
      c.moveTo(-24,4)
      c.bezierCurveTo(-8,27,9,-25,24,-4)
      c.stroke()
    }
    c.fillStyle='#ffffffc9'
    c.beginPath()
    c.ellipse(-11,-15,8,2.5,-.56,0,2*Math.PI)
    c.fill()
    c.strokeStyle='#ffffffb0'
    c.lineWidth=1.6
    c.beginPath()
    c.arc(0,0,r-3,.25,1.23)
    c.stroke()
    c.restore()
    c.font='900 39px Arial, sans-serif'
    c.textAlign='center'
    c.lineJoin='round'
    c.lineWidth=4
    c.strokeStyle='#0b0d26'
    c.strokeText('?',0,14)
    c.fillStyle='#32244d'
    c.fillText('?',0,15)
    c.fillStyle=metal(c,15,['#fff','#fff',color])
    c.fillText('?',0,13)
  }
  cache.set(key,canvas)
  return canvas
}
