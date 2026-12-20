import {arrival,clamp,ease} from './pack.ts'
import type {layout} from './pack.ts'
type Spot=ReturnType<typeof layout>[number]

// A small damped landing follows the arc. The back always faces the camera.
export function flight(spot:Spot,i:number,height:number,t:number){
  const travel=1-(1-t)**3,arc=Math.sin(t*Math.PI)
  const settle=Math.sin(clamp((t-.67)/.33)*Math.PI*2)*(1-t)
  const side=i%2?1:-1
  return {
    x:spot.x*travel+side*spot.w*.33*arc,
    y:spot.y*travel-height*.19*arc+spot.w*.2*settle,
    yaw:side*(60*(1-t)-20*arc),
    bank:(i-2)*14*(1-t)+side*(10*arc+12*settle),
    scale:.24+.76*ease(t)+arc*.24+.21*settle
  }
}

export const flightTime=(ms:number,i:number)=>(ms-800-i*90)/675

type Pen=CanvasRenderingContext2D
function spark(color:string){
  const tile=document.createElement('canvas')
  tile.width=tile.height=32
  const ctx=tile.getContext('2d')!
  const g=ctx.createRadialGradient(16,16,0,16,16,16)
  g.addColorStop(0,'white');g.addColorStop(.16,color);g.addColorStop(.42,color+'65');g.addColorStop(1,color+'00')
  ctx.fillStyle=g;ctx.fillRect(0,0,32,32)
  return tile
}

// Small pre-rendered sprites, sampled on the same clock as the seal and the cards.
export function currents(){
  const lights=['#85faff','#52a7ff','#ffd18c'].map(spark)
  const dust=Array.from({length:84},(_,j)=>{
    const phase=j*2.399963
    return {k:j/84,phase,scatter:Math.sin(phase),size:5+9*Math.sin(j*1.73)**4,
      light:lights[j%7===0?2:j%2]}
  })
  return (c:Pen,w:number,h:number,spots:Spot[],ms:number)=>{
    if(ms<=0||ms>=arrival)return
    const radius=Math.min(w,h)*.48
    c.save();c.translate(w/2,h/2);c.globalCompositeOperation='lighter'
    for(let lane=0;lane<spots.length;lane++){
      const spot=spots[lane]
      const fly=flightTime(ms,lane)
      for(const {k,phase:seed,scatter,size,light} of dust){
        // The spiral reverses as the seal breaks. Each speck has its own launch time.
        const release=ms>=460
        const p=release?(ms-460-k*380)/520:(ms-k*165)/380
        if(p>0&&p<1){
          const u=release?p:1-p
          const theta=lane*2*Math.PI/spots.length+ms*.003-u*2.45+scatter*.065
          const r=radius*u*(1+scatter*.055)
          const x=Math.cos(theta)*r,y=Math.sin(theta)*r
          c.globalAlpha=Math.min(1,Math.sin(Math.PI*p)*1.55)
          c.drawImage(light,x-size/2,y-size/2,size,size)
          if(size>10){
            const tail=theta+.07,dist=r-radius*.043
            c.strokeStyle=lane%2?'#ffdb93':'#a0faff'
            c.beginPath()
            c.moveTo(x,y)
            c.lineTo(Math.cos(tail)*dist,Math.sin(tail)*dist)
            c.stroke()
          }
        }
        const t=(fly+.35-k*.55)/1.15
        if(t<=0||t>=1)continue
        const point=flight(spot,lane,h,t)
        const angle=seed+t*7
        const spread=spot.w*(.12+.29*Math.sin(Math.PI*t))*(.35+.65*Math.cos(seed*2)**2)
        const x=point.x+Math.cos(angle)*spread
        const y=point.y+Math.sin(angle)*spread
        c.globalAlpha=Math.sin(t*Math.PI)*.82*clamp((arrival-ms)/180)
        c.drawImage(light,x-size/2,y-size/2,size,size)
      }
    }
    c.restore()
  }
}
