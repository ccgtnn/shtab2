import type {Entrance} from '../../animation/legendEntrance.ts'
import type {Pen} from '../stage.ts'
export {halo,ring} from '../effects.ts'
export {noise,tau} from '../stage.ts'
export type Brush=(c:Pen,s:Entrance)=>void

export function repeat(c:Pen,n:number,draw:(i:number)=>void){
  for(let i=0;i<n;i++){c.save();draw(i);c.restore()}
}
export function pair(c:Pen,draw:()=>void){
  repeat(c,2,i=>{c.scale(i?-1:1,1);draw()})
}
export function metal(c:Pen,color:string,shade:string){
  const g=c.createLinearGradient(0,-1.5,0,1.5)
  for(const [p,k] of [[0,color],[.26,'#ffffec'],[.4,shade],[.58,color],[.74,'#fffde0'],[1,shade]] as const)g.addColorStop(p,k)
  return g
}
const paths=new Map<string,Path2D>()
export function shape(c:Pen,d:string,fill:string|CanvasGradient,edge?:string){
  let p=paths.get(d)
  if(!p){p=new Path2D(d);paths.set(d,p)}
  c.fillStyle=fill;c.fill(p)
  if(edge){c.lineWidth=.023;c.strokeStyle=edge;c.stroke(p)}
}
export function orb(c:Pen,r:number,hue:string,shadow:string){
  const g=c.createRadialGradient(-r*.36,-r*.45,0,0,0,r)
  g.addColorStop(0,'#fffde8');g.addColorStop(.31,hue);g.addColorStop(.86,shadow);g.addColorStop(1,hue)
  c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.fill()
}
