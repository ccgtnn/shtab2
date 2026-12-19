import {paintFace} from '../scene/tokenCanvas.ts'
import {metal,gold,steel} from '../scene/statPaint.ts'
import {frameRadius as R} from './markers.ts'
import type {Settings} from './settings.ts'

type Context=CanvasRenderingContext2D
type Finish=Exclude<Settings['material'],'C'>
const turn=Math.PI*2

function arc(c:Context,r:number,width:number,color:string|CanvasGradient,a=0,b=turn){
  c.beginPath()
  c.arc(0,0,r,a,b)
  c.lineWidth=width
  c.strokeStyle=color
  c.stroke()
}

function star(c:Context,a:number,r:number,size:number,color:string){
  c.beginPath()
  c.arc(Math.cos(a)*r,Math.sin(a)*r,size,0,turn)
  c.fillStyle=color
  c.fill()
}

// Coordinates are relative to the frame centre. Clip every finish to the same annulus.
function band(c:Context,w:number){
  c.beginPath()
  c.arc(0,0,R+w/2,0,turn)
  c.arc(0,0,R-w/2,0,turn,true)
  c.clip('evenodd')
}

function facets(c:Context,w:number,palette:string[]){
  const step=turn/36
  for(let i=0;i<36;i++){
    c.save()
    c.rotate(i*step)
    const half=R*Math.tan(step/2)
    const peak=(i%3-1)*w*.22
    const points=[[-half,-w/2],[half,-w/2],[half,w/2],[-half,w/2]]
    c.translate(0,-R)
    for(let j=0;j<4;j++){
      const [x,y]=points[j], [u,v]=points[(j+1)%4]
      c.beginPath()
      c.moveTo(half*.32,peak)
      c.lineTo(x,y)
      c.lineTo(u,v)
      c.closePath()
      c.fillStyle=palette[(i*3+j*5)%palette.length]
      c.fill()
    }
    c.restore()
  }
}

function glass(c:Context,w:number,image:HTMLImageElement|HTMLCanvasElement){
  // The two bevels refract the portrait edge in opposite directions.
  for(const sign of [-1,1]){
    c.save()
    c.beginPath()
    c.arc(0,0,R+sign*w/2,0,turn)
    c.arc(0,0,R,0,turn,true)
    c.clip('evenodd')
    c.rotate(sign*.055)
    const zoom=1+w*(sign>0?.85:.22)/R
    c.scale(zoom,zoom)
    c.translate(-160,-152)
    paintFace(c,image)
    c.restore()
  }
  arc(c,R,w,metal(c,R,['#b9ffffaa','#25769999','#8446b2bb','#4adbd888','#ebfbffcc']))
  facets(c,w,['#ccffffbc','#12245fa0','#69f1ff88','#32579287','#fff9','#da9eff99','#0c295f88'])
  for(let i=0;i<12;i++){
    const a=i*turn/12
    arc(c,R-w*.23,1.5,'#dafcffcd',a,a+.21)
    arc(c,R+w*.26,2,'#fff9',a+.2,a+.4)
  }
}

function energy(c:Context,w:number){
  const plasma=c.createRadialGradient(0,0,R-w/2,0,0,R+w/2)
  const stops=['#30116c','#5640cf','#cdffff','#139bd1','#071347']
  stops.forEach((v,i)=>plasma.addColorStop(i/4,v))
  arc(c,R,w,plasma)
  for(const sign of [-1,1]){
    c.beginPath()
    for(let i=0;i<=240;i++){
      const a=i*turn/240,r=R+sign*w*.32*Math.sin(6*a)
      c.lineTo(r*Math.cos(a),r*Math.sin(a))
    }
    c.lineWidth=1.3
    c.strokeStyle='#bcfaff'
    c.stroke()
  }
}

function obsidian(c:Context,w:number){
  arc(c,R,w,'#090910')
  facets(c,w,['#131425','#423755','#090813','#232339','#575570','#100f19','#181623'])
  for(let i=0;i<12;i++){
    c.save()
    c.rotate((i+.5)*turn/12)
    c.translate(0,-R)
    c.strokeStyle='#f4bf60'
    c.lineWidth=1.4
    c.beginPath()
    c.moveTo(-15,-w/2)
    c.lineTo(-10,-w*.1)
    c.lineTo(-14,w*.12)
    c.lineTo(-8,w/2)
    c.stroke()
    c.scale(1,w/20)
    c.shadowBlur=6
    c.shadowColor='#ff9c29'
    c.strokeStyle='#ffe099'
    c.beginPath()
    c.moveTo(0,7)
    c.lineTo(0,-7)
    c.lineTo(5,-2)
    c.lineTo(0,2)
    if(i%2)c.lineTo(-4,-2)
    c.stroke()
    c.restore()
  }
}

function heavens(c:Context,w:number){
  arc(c,R,w,metal(c,R,steel))
  arc(c,R,w*.74,metal(c,R,['#121135','#424183','#090c29','#174275','#110e34']))
  for(let i=0;i<110;i++)star(c,i*2.4,R+w*.3*Math.sin(37*i),.4+i%4*.18,'#cde6ff')
  for(let i=0;i<6;i++){
    const a=i*turn/6+.1
    c.beginPath()
    for(let j=0;j<4;j++){
      const t=a+j*.095,r=R+Math.sin(4*j+i)*w*.22
      c.lineTo(r*Math.cos(t),r*Math.sin(t))
    }
    c.strokeStyle='#aadeffb0'
    c.lineWidth=1
    c.stroke()
    for(let j=0;j<4;j++)star(c,a+j*.095,R+Math.sin(4*j+i)*w*.22,j===1?2:1.3,'#fff4c0')
  }
}

const finishes={C1:glass,C2:energy,C3:obsidian,C4:heavens}
export function finish(c:Context,kind:Finish,w:number,image:HTMLImageElement|HTMLCanvasElement){
  c.save()
  band(c,w)
  finishes[kind](c,w,image)
  const rim=metal(c,R,kind==='C1'?steel:gold)
  for(const sign of [-1,1])arc(c,R+sign*(w/2-1),2,rim)
  c.restore()
}

// Only this pass changes with time. The caller owns the clock and static layers.
export function highlights(c:Context,kind:Finish,w:number,t:number,intensity:number){
  c.save()
  c.translate(0,-8)
  band(c,w)
  c.globalCompositeOperation='lighter'
  const light=intensity/100
  if(kind==='C4'){
    for(let i=0;i<24;i++){
      c.globalAlpha=light*Math.pow(.5+.5*Math.cos(t*(1+i%4*.35)+i*7),3)
      star(c,i*2.4,R+w*.3*Math.sin(37*i),2.1,'#fff8de')
    }
  }else{
    const flow=kind==='C2'
    const phase=kind==='C3'?t%7:t
    const head=phase*(flow?1.3:kind==='C3'?3.4:.38)
    const power=kind==='C3'?Math.max(0,Math.sin(Math.min(phase,2)*Math.PI/2)):1
    for(let i=0;i<(flow?3:1);i++){
      const start=head+i*turn/3
      for(let j=0;j<16;j++){
        const a=start-j*.036
        c.globalAlpha=light*power*(1-j/16)*(.75+.25*Math.sin(4*t+i))
        const radius=R+(flow?Math.sin(6*a+t)*w*.28:0)
        arc(c,radius,flow?2.5:w*.9,kind==='C3'?'#f59028':'#a3ecff',a,a+.039)
      }
      if(flow){
        c.globalAlpha=light
        star(c,start,R+w*.28*Math.sin(6*start+t),2.6,'#fff')
        star(c,start-.14,R+w*.4*Math.sin(t*8+i),1.5,'#e2fcff')
      }
    }
  }
  c.restore()
}
