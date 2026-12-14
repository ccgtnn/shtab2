import {clamp} from './death.ts'

const sectors=32,rings=12
const unit=Array.from({length:sectors},(_,i)=>{
  const a=i*2*Math.PI/sectors
  return [Math.cos(a),Math.sin(a)]
})

// One centre vertex, then closed rings. The rim fits inside the outer polygon.
function topology(){
  const triangles:number[]=[]
  for(let k=0;k<rings;k++){
    for(let i=0;i<sectors;i++){
      const a=1+k*sectors+i,b=1+k*sectors+(i+1)%sectors
      if(k===0)triangles.push(0,a,b)
      else triangles.push(a-sectors,a,b,b,b-sectors,a-sectors)
    }
  }
  return new Uint32Array(triangles)
}
export const vortexIndices=topology()
export const vortexSize=2*(1+sectors*rings)
export function vortex(out:Float32Array,t:number){
  const u=clamp(t/.78),pull=u**3
  out[0]=out[1]=0
  let j=2
  for(let k=1;k<=rings;k++){
    const f=k/rings
    // Different angular velocity per ring. Keep a finite radius even when hidden.
    const angle=u*u*(2.9+3.2*(1-f))
    const r=1.025*f*(1-.975*pull)*(1-.48*u*(1-f))
    const c=Math.cos(angle)*r,s=Math.sin(angle)*r
    for(const [x,y] of unit){
      out[j++]=x*c-y*s
      out[j++]=x*s+y*c
    }
  }
  return out
}

export function ghost(t:number){
  const u=clamp((t-.08)/.92)
  return {y:-1.34*u*u*(2-u),scale:1+.18*u,
    alpha:.68*Math.sin(Math.PI*u)**.8*(1-u*.55),original:1-clamp((t-.1)/.45)}
}
export function split(t:number,side:number){
  const u=clamp((t-.32)/(1-.32)),shift=side*.48*u*(2-u)
  return {x:shift,y:shift+.63*u*u,angle:side*.29*u,alpha:1-u*u}
}
export function dust(kind:'void'|'rise'|'rift',i:number,t:number){
  const f=(i*17%37)/37,a=i*2.39996
  if(kind==='void'){
    const u=clamp((t-.22*f)/(.78-.22*f))
    const r=(1.1+.55*f)*(1-u*u)
    const angle=a+8*u*u
    return {x:r*Math.cos(angle),y:r*Math.sin(angle),alpha:Math.sin(Math.PI*u)}
  }
  if(kind==='rise'){
    const u=clamp((t-.38*f)/.62)
    return {x:.78*Math.cos(a)+.09*Math.sin(5*u+a),y:.56*Math.sin(a)-1.83*u,alpha:Math.sin(Math.PI*u)}
  }
  const u=clamp((t-.29-.24*f)/.47)
  const start=.68*Math.cos(a)
  return {x:start+.48*Math.sin(a)*u,y:-start+1.65*u*u-.24*u,alpha:Math.sin(Math.PI*u)}
}
