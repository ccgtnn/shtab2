import {clamp} from './death.ts'

const tau=2*Math.PI
const seed=(i:number)=>(i*23%37)/37
const ease=(x:number)=>x*x*(3-2*x)

// Local rim coordinates. Spine, then two short side branches.
export function frost(i:number,growth:number){
  const a=tau*i/12,dx=Math.cos(a),dy=Math.sin(a)
  const u=clamp(growth*1.38-.38*seed(i))
  const length=u*(.43+.51*seed(i+1))
  const x=dx*(1-.55*length),y=dy*(1-.55*length)
  const fork=length*.22
  return [dx,dy,dx*(1-length),dy*(1-length),x,y,
    x-(dx+dy)*fork,y-(dy-dx)*fork,x-(dx-dy)*fork,y-(dy+dx)*fork]
}

export function crystal(i:number,t:number){
  const u=clamp((t-.5)*2),a=(i+.5)*tau/12
  const d=(1-(1-u)**2)*(.38+seed(i)*.86)
  return {x:Math.cos(a)*d,y:Math.sin(a)*d+.94*u*u,angle:(i%2?1:-1)*u*(.6+seed(i)),alpha:1-u*u}
}

// Time starts at emission. The ballistic phase starts from rest after the hold.
export function drop(i:number,t:number){
  const f=seed(i),a=i*2.399963
  const spread=1-(1-clamp(t/(.32+.12*f)))**3
  const fall=clamp((t-.56)/.44)
  const r=(.75+.83*f)*spread
  return {x:Math.cos(a)*r,y:Math.sin(a)*r*.72-.23*spread+fall*fall*(1.1+f),
    size:.023+.076*f*f,alpha:clamp(t*8)*(1-fall*fall)}
}

// Four connected segments and one fork. Continuous motion instead of random flashes.
export function bolt(i:number,phase:number){
  const a=i*tau/5+.12*Math.sin(phase*6+i),dx=Math.cos(a),dy=Math.sin(a)
  const k=.11+.06*Math.sin(i*11+phase*14)
  const point=(r:number,s:number)=>[dx*r-dy*s,dy*r+dx*s]
  return [0,0,...point(.27,k),...point(.46,-k),...point(.68,k*.65),...point(.98,0),
    ...point(.61,-.27),...point(.79,-.24+k)]
}
export function charge(t:number){
  return Math.max(0,1-((t-.56)/.109)**2)**2
}
export function stripShift(i:number,t:number){
  const u=clamp((t-.24)/.4)
  return .075*Math.sin(Math.PI*u)**2*Math.sin(27*u+i*4)
}

// A positive radius at fixed angles gives one simple mask with no winding motion.
export function contour(kind:'blood'|'shadow',t:number){
  const points:number[]=[]
  const shadow=kind==='shadow'
  const u=ease(clamp(shadow?(t-.06)/.65:(t-.19)/.38))
  for(let i=0;i<48;i++){
    const a=i*tau/48
    const lobe=shadow?(.5+.5*Math.cos(6*a+.58*Math.sin(3*a+7*t)))**2:
      .5+.28*Math.sin(7*a+5*t)+.22*Math.cos(11*a-6*t)
    const r=1.025*(1-u)**(1+3.6*lobe)+.006
    points.push(r*Math.cos(a),r*Math.sin(a))
  }
  return points
}
