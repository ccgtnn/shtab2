import type {CardExit} from '../domain/cardExit.ts'
import {exitPose,type Origin,type Destination} from '../animation/cardExit.ts'
import {back} from '../shared/cardBack.ts'
import type {Back} from '../shared/deckLook.ts'

export function drawExit(c:CanvasRenderingContext2D,mode:CardExit,from:Origin,to:Destination,
  t:number,image?:HTMLCanvasElement,cover?:Back){
  if(t>=1||mode==='off')return
  const {x,y,width:w,height:h,angle,alpha,edge}=exitPose(mode,from,to,t)
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  const glow=Math.sin(Math.PI*t)
  c.save()
  c.globalAlpha*=mode==='embers'?Math.min(1,alpha*2):alpha
  if(mode==='embers'){
    c.beginPath()
    c.rect(-w/2,-h/2,w,h*edge)
    c.clip()
  }
  if(image)c.drawImage(image,-w/2,-h/2,w,h)
  else back(c,w,h,cover)
  c.restore()
  if(mode==='embers'){
    const line=h*(edge-.5)
    c.globalCompositeOperation='lighter'
    c.globalAlpha*=glow
    const g=c.createLinearGradient(0,line-h*.11,0,line+h*.06)
    g.addColorStop(0,'#ff752000');g.addColorStop(.62,'#ff98299c')
    g.addColorStop(.65,'#fff8be');g.addColorStop(1,'#ff6a0000')
    c.fillStyle=g
    c.fillRect(-w*.5,line-h*.11,w,h*.17)
    for(let i=0;i<36;i++){
      const a=(t*2.7+i*.618)%1
      c.fillStyle=i%3?'#ffc06b':'#fff7d8'
      const size=Math.max(1,w*.024)*(1-a)
      c.fillRect(w*(.47*Math.sin(i*19)+a*.12*Math.cos(i*7)),line+h*a*.32,size,size*1.6)
    }
  }else if(mode==='fold'){
    c.globalAlpha*=glow*glow
    c.fillStyle='#fff1bf'
    c.shadowColor='#ffac4e';c.shadowBlur=10
    c.fillRect(-1,-h/2,2,h)
  }
  c.restore()
}
