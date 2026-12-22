import {impactFrame} from '../animation/impactFrame.ts'
import type {Damage} from '../domain/creatureStates.ts'
import type {Circle} from '../scene/aim.ts'

type Pen=CanvasRenderingContext2D
type Style='strike'|'storm'|'spell'

// Separate silhouettes keep a pierced shield readable without relying on hue.
function seal(c:Pen,armor:boolean,cold:boolean,value:number){
  const rim=!value?'#ffdc78':armor?'#9feaff':cold?'#ddd6ff':'#ffcd74'
  const ink=armor?'#061c39':'#350916'
  c.beginPath()
  if(armor){
    c.moveTo(-.87,-.57);c.lineTo(0,-.76);c.lineTo(.87,-.57)
    c.bezierCurveTo(.86,.3,.74,.54,0,.81)
    c.bezierCurveTo(-.74,.54,-.86,.3,-.87,-.57)
  }else{
    c.moveTo(-1,0);c.lineTo(-.72,-.47);c.lineTo(-.27,-.56)
    c.lineTo(0,-.78);c.lineTo(.27,-.56);c.lineTo(.72,-.47)
    c.lineTo(1,0);c.lineTo(.72,.47);c.lineTo(.27,.56)
    c.lineTo(0,.78);c.lineTo(-.27,.56);c.lineTo(-.72,.47)
  }
  c.closePath()
  c.lineJoin='round'
  c.lineWidth=.23;c.strokeStyle='#080716';c.stroke()
  const g=c.createLinearGradient(0,-.74,0,.78)
  g.addColorStop(0,armor?'#aaf6ff':'#ffb07a')
  g.addColorStop(.27,armor?'#187ebc':'#cb2640')
  g.addColorStop(.52,armor?'#0d4079':'#870f29')
  g.addColorStop(.96,ink)
  c.fillStyle=g;c.fill()
  c.lineWidth=.075;c.strokeStyle=rim;c.stroke()
  c.lineWidth=.13;c.strokeStyle=ink
  c.font='900 1px Georgia,serif'
  c.textAlign='center'
  if(!value){
    c.beginPath()
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,r=i%2?.17:.48
      c.lineTo(Math.cos(a)*r,Math.sin(a)*r)
    }
    c.closePath()
    c.stroke()
    c.fillStyle='#ffe082';c.fill()
    return
  }
  const text='−'+value
  c.strokeText(text,0,.32,1.43)
  c.fillStyle=armor?'#e5fcff':'#fff6d9'
  c.fillText(text,0,.32,1.43)
}

export function damage(c:Pen,p:Circle,value:number,age:number,style:Style='spell',loss?:Damage){
  const frame=impactFrame(p.r,age,loss?.hp??value,loss?.armor??0,!!loss?.block)
  if(!frame)return
  const {size,y,alpha,flash,marks}=frame
  c.save()
  c.translate(p.x,p.y)
  const divine=loss?.block==='divine'
  if(flash&&!divine){
    const radius=p.r*(1.6-.5*flash)
    const glow=c.createRadialGradient(0,0,0,0,0,radius)
    glow.addColorStop(0,'#fffce4')
    glow.addColorStop(.48,marks[0].armor?'#53ceff99':style==='storm'?'#a490ff99':'#ff812499')
    glow.addColorStop(1,'#ffffff00')
    c.globalAlpha=alpha*flash*(style==='strike'?.55:1)
    c.fillStyle=glow;c.fillRect(-radius,-radius,radius*2,radius*2)
  }
  c.globalAlpha=alpha
  for(const mark of marks){
    c.save()
    c.translate(0,y+mark.y)
    const radius=divine?size*.74:size
    c.scale(radius,radius)
    seal(c,mark.armor,style==='storm',mark.value)
    c.restore()
  }
  c.restore()
}
