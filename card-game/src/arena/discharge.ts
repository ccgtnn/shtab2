import {conductor} from '../animation/spellAtmosphere.ts'
import {noise,tau} from '../summon/stage.ts'
import {haze,glint,type Pen} from './spellLight.ts'

// Coordinates along the source-to-target axis. Forks share their parent joint.
export function discharge(c:Pen,len:number,reach:number,width:number,seed:number,ms:number,power:number){
  if(len<1||!power||!reach)return
  const amp=Math.min(len*.14,width*6)
  const spine=new Path2D(),twigs=new Path2D()
  for(let i=0;i<=26;i++){
    const v=conductor(i/26,reach,seed,ms)
    const x=v.along*len,y=v.across*amp
    spine.lineTo(x,y)
    if(i%4!==2||i>=23)continue
    const sign=i%8===2?1:-1
    twigs.moveTo(x,y)
    const size=amp*(.6+noise(i+seed)*1.1)
    for(let j=1;j<=7;j++){
      const px=Math.min(reach*len,x+size*(.14*j+.35*Math.sin(j*7+i+ms*.011)))
      const py=y+sign*size*(j*.19+.14*Math.cos(j*5+i))
      twigs.lineTo(px,py)
      if(j===4){twigs.lineTo(px-.44*size,py+sign*size*.37);twigs.moveTo(px,py)}
    }
  }
  c.save();c.globalCompositeOperation='lighter';c.lineCap='round';c.lineJoin='round'
  const stroke=(p:Path2D,color:string,w:number,alpha:number)=>{
    c.globalAlpha=power*alpha;c.strokeStyle=color;c.lineWidth=w;c.stroke(p)
  }
  stroke(twigs,'#495eff',width*1.6,.36)
  stroke(twigs,'#94ddff',Math.max(1,width*.32),.91)
  stroke(spine,'#5022fc',width*6,.21)
  stroke(spine,'#228fff',width*2.6,.53)
  stroke(spine,'#faffff',width,.97)
  c.globalAlpha=power
  haze(c,len*reach,0,width*8,'#765aff',.84)
  glint(c,len*reach,0,width*5,'#d6ffff')
  c.restore()
}

export function corona(c:Pen,x:number,y:number,r:number,age:number,power:number){
  c.save();c.translate(x,y);c.globalAlpha=power
  c.globalCompositeOperation='lighter'
  for(let i=0;i<12;i++){
    c.rotate(tau/12)
    const d=r*(.76+noise(i)*.66+age*.002)
    c.beginPath();c.moveTo(r*.66,0);c.lineTo(d*.85,r*.12);c.lineTo(d,0)
    c.lineWidth=Math.max(1,r*.033);c.strokeStyle=i%2?'#708cff':'#c6faff';c.stroke()
    if(i%3===0)glint(c,d,0,r*.16,'#d8fbff')
  }
  c.restore()
}
