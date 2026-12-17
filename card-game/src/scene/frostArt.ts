import {noise,tau,type Pen} from '../summon/stage.ts'
import {cloudPlates} from './cloudPlates.ts'

export const unit=(x:number)=>Math.max(0,Math.min(1,x))
export function line(c:Pen,path:Path2D,width:number,color:string){
  c.strokeStyle=color;c.lineWidth=width;c.stroke(path)
}
function snow(){
  const p=new Path2D()
  for(let i=0;i<6;i++){
    const a=i*tau/6,x=Math.cos(a),y=Math.sin(a)
    p.moveTo(0,0);p.lineTo(x,y)
    for(const d of [.42,.66])for(const sign of [-1,1]){
      p.moveTo(x*d,y*d);p.lineTo(x*(d+.2)-sign*y*.19,y*(d+.2)+sign*x*.19)
    }
    p.moveTo(x*.29,y*.29);p.lineTo(Math.cos(a+tau/6)*.29,Math.sin(a+tau/6)*.29)
  }
  return p
}
let flake:Path2D|undefined
export function sigil(c:Pen,x:number,y:number,r:number,a:number){
  c.save();c.translate(x,y);c.rotate(a);c.scale(r,r)
  const shape=flake??=snow()
  if(r>10){
    line(c,shape,.105,'#2d76ff68')
    line(c,shape,.051,'#66eaffac')
  }
  line(c,shape,Math.max(.018,1/r),'#efffff')
  c.restore()
}

let clouds:HTMLCanvasElement[]|undefined
export function mist(c:Pen,i:number,x:number,y:number,w:number,h:number,alpha:number){
  if(alpha<=0)return
  clouds??=cloudPlates().map(plate=>{
    const p=plate.getContext('2d')!
    p.globalCompositeOperation='source-in'
    const frost=p.createLinearGradient(0,0,0,plate.height)
    frost.addColorStop(0,'#c9ffff')
    frost.addColorStop(.48,'#6fcaff')
    frost.addColorStop(1,'#6953ff')
    p.fillStyle=frost
    p.fillRect(0,0,plate.width,plate.height)
    return plate
  })
  c.save();c.globalAlpha*=unit(alpha)*.66
  c.drawImage(clouds[i%2],x-w/2,y-h/2,w,h)
  c.restore()
}

// A split, faceted spear. Local Y points away from the tip.
export function spear(c:Pen,x:number,y:number,a:number,l:number,w:number){
  c.save();c.translate(x,y);c.rotate(a);c.scale(w,l)
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    c.beginPath();c.moveTo(0,-1);c.lineTo(1,.33);c.lineTo(.3,.73);c.lineTo(0,.86)
    c.fillStyle=side<0?'#80eaff':'#3362d6';c.fill()
    c.beginPath();c.moveTo(0,-1);c.lineTo(.42,.16);c.lineTo(0,.86)
    c.fillStyle=side<0?'white':'#b1fff9';c.fill()
    c.beginPath();c.moveTo(.42,.16);c.lineTo(1,.33);c.lineTo(.3,.73)
    c.fillStyle=side<0?'#458ce6':'#62dfff';c.fill()
    c.restore()
  }
  c.restore()
}

export function ribbon(c:Pen,p:Path2D,r:number){
  line(c,p,r*.4,'#1e60eb44')
  line(c,p,r*.19,'#328aff77')
  line(c,p,r*.078,'#54edffbd')
  line(c,p,Math.max(.8,r*.026),'#edffff')
}
export function motes(c:Pen,x:number,y:number,r:number,age:number,count:number){
  for(let i=0;i<count;i++){
    const a=tau*noise(i+161),t=(noise(i+7)+age*.001)%1
    const size=(.02+.065*noise(i+36))*r*Math.sin(t*Math.PI)
    const u=x+Math.cos(a)*r*t*1.95,v=y+Math.sin(a)*r*t*1.4
    c.fillStyle=i%3?'#dfffff':'#61dfff'
    c.fillRect(u-size,v-size*.3,size*2,size*.6)
    c.fillRect(u-size*.2,v-size*1.6,size*.4,size*3.2)
  }
}

// Fractures grow outwards from the rim, leaving the centre readable.
export function fracture(c:Pen,q:{x:number,y:number,r:number},id:number,t:number){
  const p=new Path2D(),r=q.r
  for(let k=0;k<6;k++){
    const a=k*tau/6+id*1.63
    const dx=Math.cos(a),dy=Math.sin(a)
    const extent=r*(.5+noise(id*12+k)*.93)*unit(t*3)
    for(let i=0;i<=5;i++){
      const d=.78*r+extent*i/5,j=extent*(noise(k*19+i+id)-.5)*.29
      const x=q.x+dx*d-dy*j,y=q.y+dy*d+dx*j
      if(!i)p.moveTo(x,y)
      else p.lineTo(x,y)
      if(i===2||i===4){
        p.lineTo(x+extent*(dx-dy)*.27,y+extent*(dy+dx)*.27)
        p.moveTo(x,y)
      }
    }
  }
  c.save();c.globalAlpha*=1-t*t
  line(c,p,r*.11,'#3686e038')
  line(c,p,1.25,'#affdffcb')
  c.restore()
}
