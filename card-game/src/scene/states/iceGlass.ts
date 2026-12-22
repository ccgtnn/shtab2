import {iceDepth,iceChip} from '../../animation/iceCrust.ts'
import {noise,tau,type Pen} from '../../summon/stage.ts'

export function iceMask(c:Pen,level:number){
  c.beginPath();c.arc(0,0,100,0,tau)
  if(level<1){
    c.moveTo(iceDepth(0,level),0)
    for(let i=1;i<=96;i++){
      const a=i*tau/96,d=iceDepth(a,level)
      c.lineTo(d*Math.cos(a),d*Math.sin(a))
    }
    c.closePath()
  }
  c.clip('evenodd')
}

// Bake a slightly different displacement in each prism once per portrait.
export function refract(c:Pen,source:HTMLCanvasElement,ratio:number){
  for(let i=0;i<17;i++){
    const a=i*tau/17,b=(i+1)*tau/17
    const depth=14+36*noise(i+8)
    c.save();c.beginPath()
    c.moveTo(Math.cos(a)*depth,Math.sin(a)*depth)
    c.arc(0,0,92,a,b);c.closePath();c.clip()
    const x=8*Math.cos(a+1),y=8*Math.sin(a+1)
    c.drawImage(source,x-100/ratio,y-100,200/ratio,200)
    c.restore()
  }
}

export function thaw(c:Pen,u:number){
  if(u<=0||u>=1)return
  if(u<.36){
    c.save();c.globalAlpha*=Math.min(1,(.36-u)*7)
    for(let i=0;i<7;i++){
      c.rotate(tau/7)
      const len=95*Math.min(1,u*(5+noise(i)*12))
      c.beginPath();c.moveTo(0,-92)
      for(let j=1;j<=7;j++){
        const x=(noise(i*7+j)-.5)*19,y=-92+len*j/7
        c.lineTo(x,y)
        if(j===4){c.lineTo(x+len*.21,y+len*.13);c.moveTo(x,y)}
      }
      c.lineWidth=4;c.strokeStyle='#12528c';c.stroke()
      c.lineWidth=1.9;c.strokeStyle='#efffff';c.stroke()
    }
    c.restore()
  }
  for(let i=0;i<35;i++){
    const {x,y,angle,size,alpha}=iceChip(i,u)
    if(!alpha)continue
    c.save();c.translate(x,y);c.rotate(angle)
    c.globalAlpha*=alpha
    c.scale(size*(.15+.7*Math.abs(Math.cos(angle))),size)
    c.beginPath();c.moveTo(-.9,-.65);c.lineTo(.25,-1.3)
    c.lineTo(.85,.43);c.lineTo(-.24,1);c.closePath()
    c.fillStyle=i%3?'#70ccffcc':'#2770cbdb';c.fill()
    c.lineWidth=.11;c.strokeStyle='#dbffff';c.stroke()
    c.beginPath();c.moveTo(-.9,-.65);c.lineTo(.25,-1.3);c.lineTo(-.24,1)
    c.fillStyle='#eeffffd4';c.fill()
    c.restore()
  }
}
