import {drawGuardFrame} from './guardFrame.ts'
import {forge} from './guardMetal.ts'
import {texture,type SurfaceFinish} from './texture.ts'
import {guardScale,type Geometry,type Guard} from './geometry.ts'

type Pen=CanvasRenderingContext2D
const cuts:Record<Guard['tauntStyle'],string>={
  A:'M0 -186 Q104 -186 177 -135 L174 -10 Q172 125 0 198 Q-172 125 -174 -10 L-177 -135 Q-104 -186 0 -186Z',
  B:'M0 -214 Q35 -143 125 -162 Q137 -134 173 -125 C167 -75 182 -53 182 0 C182 94 120 143 58 164 Q14 179 0 208 Q-14 179 -58 164 C-120 143 -182 94 -182 0 C-182 -53 -167 -75 -173 -125 Q-137 -134 -125 -162 Q-35 -143 0 -214Z',
  C:'M0 -168 Q106 -168 188 -199 L182 -30 Q177 165 0 186 Q-177 165 -182 -30 L-188 -199 Q-106 -168 0 -168Z',
  D:'M0 -211 C48 -151 118 -139 188 -171 Q160 -94 173 -3 C184 101 59 143 0 210 C-59 143 -184 101 -173 -3 Q-160 -94 -188 -171 C-118 -139 -48 -151 0 -211Z',
  E:'M0 -178 C116 -178 174 -122 174 -32 C174 87 81 136 0 216 C-81 136 -174 87 -174 -32 C-174 -122 -116 -178 0 -178Z',
  F:'M0 -200 L75 -164 H151 Q151 -129 192 -123 L181 26 Q172 98 97 139 L0 199 L-97 139 Q-172 98 -181 26 L-192 -123 Q-151 -129 -151 -164 H-75Z',
  T1:'M0 -197 Q84 -158 185 -157 L180 -17 Q174 127 0 210 Q-174 127 -180 -17 L-185 -157 Q-84 -158 0 -197Z',
  T2:'M-122 -180 H122 L193 -111 V18 L165 110 L64 178 L0 207 L-64 178 L-165 110 L-193 18 V-111Z',
  T3:'M0 -206 Q82 -121 198 -192 Q163 -114 183 -42 L198 -61 Q186 51 135 92 Q61 142 0 214 Q-61 142 -135 92 Q-186 51 -198 -61 L-183 -42 Q-163 -114 -198 -192 Q-82 -121 0 -206Z'
}
export function guardMetal(state:Guard['taunt'],legend:boolean){
  return state==='active'?(legend?'gold':'steel'):undefined
}

export function guardSweep(time:number){
  const progress=time%4
  return progress<1?(progress*2-1)*230:undefined
}

// First paint on the empty portrait cache. Fade the finished shield only once.
export function guard(c:Pen,s:Geometry & Guard & SurfaceFinish & {legend:boolean}){
  const metal=guardMetal(s.taunt,s.legend),gold=metal==='gold'
  if(s.taunt==='none')return
  const {x,y}=guardScale(s)
  const outer=new Path2D(cuts[s.tauntStyle])
  function finish(colors:string[]){
    const g=c.createLinearGradient(-145,-183,111,195)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    return g
  }
  c.save()
  c.scale(x,y)
  c.lineJoin='round'
  if(metal&&s.tauntStyle==='B'&&drawGuardFrame(c,metal)){
    texture(c,outer,s)
  }else if(metal){
    c.fillStyle=finish(gold?
      ['#ffc459','#814215','#301509','#64310f','#ce8836']:
      ['#96c5ed','#37516f','#0a1426','#233b57','#659dc3'])
    c.fill(outer)
    texture(c,outer,s)
    forge(c,outer,metal)
  }else{
    c.fillStyle='#6b7280'
    c.fill(outer)
    c.strokeStyle='#cbd3db'
    c.lineWidth=6
    c.stroke(outer)
  }
  c.restore()
  if(!metal){
    c.save()
    c.globalCompositeOperation='destination-out'
    c.globalAlpha=1-s.ghost/100
    c.fillRect(-260,-260,520,520)
    c.restore()
  }
}

// Cache the outline with the portrait and reuse the frame clock.
export function guardGlint(s:Geometry & Guard){
  const path=new Path2D(cuts[s.tauntStyle])
  const {x,y}=guardScale(s)
  return (c:Pen,time:number,intensity:number)=>{
    const pos=guardSweep(time)
    if(pos===undefined)return
    c.save()
    c.scale(x,y)
    c.save()
    c.clip(path)
    const g=c.createLinearGradient(pos-38,-10,pos+38,10)
    g.addColorStop(0,'#fff0bd00')
    g.addColorStop(.5,'#fff5bf')
    g.addColorStop(1,'#fff0bd00')
    c.globalCompositeOperation='lighter'
    c.globalAlpha=intensity
    c.strokeStyle=g
    c.lineJoin='round'
    c.lineWidth=30
    c.stroke(path)
    c.restore()
    const flash=Math.max(0,1-Math.abs(pos-82)/48)
    if(s.tauntStyle==='B'&&flash){
      c.translate(122,-158)
      c.globalCompositeOperation='lighter'
      c.globalAlpha=intensity*flash
      const light=c.createRadialGradient(0,0,0,0,0,38)
      light.addColorStop(0,'#fffde7')
      light.addColorStop(1,'#ff9d1600')
      c.fillStyle=light
      c.fillRect(-38,-38,76,76)
      c.beginPath()
      c.moveTo(0,-32)
      for(let i=0;i<4;i++){
        c.quadraticCurveTo(2,-2,32,0)
        c.rotate(Math.PI/2)
      }
      c.fillStyle='#fffce2'
      c.fill()
    }
    c.restore()
  }
}
