import type {ActionFx} from '../domain/actionFx.ts'
import type {Circle} from './aim.ts'

// Work in target radii so the same shapes fit an editor sample, unit or hero.
export function glyph(c:CanvasRenderingContext2D,fx:ActionFx,a:Circle,b:Circle,t:number,end:number){
  const color=fx.color,alpha=Math.min(1,t*7)*(1-end),tau=2*Math.PI
  c.translate(b.x,b.y)
  c.scale(b.r,b.r)
  c.lineCap='round'
  c.lineJoin='round'
  const stroke=(width:number,k:number,ink=color)=>{
    c.lineWidth=width;c.globalAlpha=alpha*k;c.strokeStyle=ink;c.stroke()
  }
  const shine=()=>{
    stroke(.17,.16);stroke(.075,.68);stroke(.023,.94,'#fff')
  }
  function spark(x:number,y:number,size:number){
    const g=c.createRadialGradient(x,y,0,x,y,size)
    g.addColorStop(0,'#ffffff');g.addColorStop(.19,color);g.addColorStop(1,color+'00')
    c.fillStyle=g;c.globalAlpha=alpha;c.fillRect(x-size,y-size,size*2,size*2)
  }
  switch(fx.visual){
    case 'lightning':{
      const self=a.x===b.x&&a.y===b.y
      const x=self?-.42:(a.x-b.x)/b.r,y=self?-2.1:(a.y-b.y)/b.r
      const d=Math.hypot(x,y),n=Math.max(9,Math.min(42,Math.ceil(d*3)))
      const phase=Math.floor(t*12),front=1-Math.pow(1-t,2)
      // Deterministic forks, independent of the game's random stream.
      function point(i:number){
        const f=i/n,offset=Math.sin(Math.PI*f)*(.24*Math.sin(i*31.3+phase*11)+.1*Math.sin(i*17+phase))
        return {x:x*(1-front*f)-y*offset/d,y:y*(1-front*f)+x*offset/d}
      }
      c.beginPath()
      for(let i=0;i<=n;i++){
        const p=point(i)
        c.lineTo(p.x,p.y)
      }
      shine()
      for(const side of [-1,1]){
        const start=point(Math.round(n*(.34+.12*side)))
        c.beginPath();c.moveTo(start.x,start.y)
        for(let i=1;i<=7;i++){
          const f=i/7,offset=side*front*(f*.68+.09*Math.sin(i*27+phase))
          c.lineTo(start.x-x*front*f*.3-y*offset/d,start.y-y*front*f*.3+x*offset/d)
        }
        stroke(.033,.78)
      }
      spark(x*(1-front),y*(1-front),.34+end*.7)
      if(end){c.beginPath();c.arc(0,0,.25+end,0,tau);stroke(.04,1-end)}
      break
    }
    case 'buff':case 'debuff':{
      const sign=fx.visual==='buff'?1:-1
      c.scale(1,sign)
      for(let i=0;i<3;i++){
        const y=.96-1.8*t+.34*i-end*.5
        c.beginPath();c.moveTo(-.53,y);c.lineTo(0,y-.34);c.lineTo(.53,y)
        shine()
      }
      for(let i=0;i<14;i++){
        const u=(t+i*.618)%1
        spark(Math.sin(i*23)*.9,1.15-u*2.4,.13*Math.sin(u*Math.PI))
      }
      break
    }
    case 'shield':{
      const size=.52+.48*(1-(1-t)**4)+.16*Math.sin(t*Math.PI)+end*.16
      c.scale(size,size)
      c.beginPath();c.moveTo(0,-1.08)
      c.quadraticCurveTo(.35,-.8,.86,-.73)
      c.bezierCurveTo(.86,.33,.79,.71,0,1.1)
      c.bezierCurveTo(-.79,.71,-.86,.33,-.86,-.73)
      c.quadraticCurveTo(-.35,-.8,0,-1.08)
      c.closePath()
      const g=c.createLinearGradient(-1,-1,1,1)
      g.addColorStop(0,color);g.addColorStop(.42,color+'26');g.addColorStop(.48,'#fff');g.addColorStop(.55,color+'22');g.addColorStop(1,color)
      c.globalAlpha=.48*alpha;c.fillStyle=g;c.fill();shine()
      c.beginPath();c.moveTo(0,-1);c.lineTo(0,1.02);stroke(.026,.75)
      spark(0,-1,.36)
      break
    }
    case 'destroy':{
      const radius=.27+1.02*(1-t)**2+end*1.2
      for(let i=0;i<9;i++){
        c.rotate(tau/9)
        c.beginPath();c.moveTo(radius,0);c.lineTo(radius+.46,-.16);c.lineTo(radius+.71,.12);c.closePath()
        c.globalAlpha=alpha*.43;c.fillStyle=color;c.fill();stroke(.029,.93)
      }
      c.rotate(t*.43)
      for(const sign of [-1,1]){
        c.beginPath();c.moveTo(-1,sign);c.lineTo(.05,-.13*sign);c.lineTo(-.09,-.03*sign);c.lineTo(1,-sign);shine()
      }
      spark(0,0,.25+t**4*.86)
      break
    }
    case 'rattle':{
      for(let i=0;i<3;i++){
        const f=(t*.76+i/3)%1
        c.beginPath();c.ellipse(0,.55-f*.92,.32+.95*f,.11+.27*f,0,0,tau);stroke(.045,1-f)
      }
      c.translate(0,.37-t*.95-end*.47)
      c.beginPath();c.arc(0,-.12,.54,.18*Math.PI,.82*Math.PI,true)
      c.lineTo(-.29,.32);c.lineTo(-.25,.58);c.lineTo(.25,.58);c.lineTo(.29,.32);c.closePath()
      shine()
      for(const sign of [-1,1]){
        spark(.22*sign,-.06,.22)
        c.beginPath();c.moveTo(.09*sign,.38);c.lineTo(.09*sign,.55);stroke(.045,.95)
      }
    }
  }
}
