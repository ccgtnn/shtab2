type Finish='plain'|'facet'|'satin'|'hammer'|'scale'|'damask'
export type SurfaceFinish={finish:Finish,relief:number}
type Pen=CanvasRenderingContext2D
const tiles=new Map<Finish,HTMLCanvasElement>()

// All tiles are neutral relief maps. The shield beneath supplies the metal colour.
function tile(kind:Finish){
  const cached=tiles.get(kind)
  if(cached)return cached
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=144
  const c=canvas.getContext('2d')!
  let seed=361
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  if(kind==='satin'){
    for(let i=0;i<440;i++){
      c.fillStyle=random()>.5?'#ffffff67':'#00000072'
      c.fillRect(random()*144-36,random()*144,12+random()*96,.4+random())
    }
  }else if(kind==='hammer'){
    for(let y=-1;y<12;y++)for(let x=-1;x<11;x++){
      const a=x*14.4+((y+2)%2)*7+random()*4,b=y*13+random()*4
      const g=c.createLinearGradient(a-5,b-6,a+4,b+6)
      g.addColorStop(0,'#000000dd')
      g.addColorStop(.52,'#66666666')
      g.addColorStop(1,'#ffffffee')
      c.fillStyle=g
      c.beginPath()
      c.ellipse(a,b,7+random()*3,7+random()*2,random()*3,0,Math.PI*2)
      c.fill()
    }
  }else if(kind==='scale'){
    for(let j=9;j>=-1;j--)for(let i=-1;i<=4;i++){
      const x=i*36+(j%2)*18,y=j*18
      const g=c.createLinearGradient(x,y-9,x,y+18)
      g.addColorStop(0,'#222')
      g.addColorStop(.8,'#888')
      g.addColorStop(1,'#fff')
      c.fillStyle=g
      c.beginPath()
      c.moveTo(x-18,y-18)
      c.lineTo(x+18,y-18)
      c.arc(x,y,18,0,Math.PI)
      c.fill()
    }
  }else{
    for(let j=-8;j<32;j++){
      c.beginPath()
      for(let x=0;x<=144;x+=2){
        const a=Math.PI*x/72,b=j*Math.PI/12
        c.lineTo(x,j*6+10*Math.sin(a+b)+3*Math.sin(3*a-b)+2*Math.sin(5*a+b))
      }
      c.strokeStyle='#000b'
      c.lineWidth=3
      c.stroke()
      c.strokeStyle='#fffe'
      c.lineWidth=1.4
      c.stroke()
    }
  }
  tiles.set(kind,canvas)
  return canvas
}

export function texture(c:Pen,outline:Path2D,s:SurfaceFinish){
  if(s.finish==='plain'||!s.relief)return
  c.save()
  c.clip(outline)
  c.globalAlpha=s.relief/100
  c.globalCompositeOperation='overlay'
  if(s.finish==='facet'){
    const g=c.createConicGradient(0,0,0)
    for(let i=0;i<16;i++){
      g.addColorStop(i/16,i%2?'#373737':'#fff')
      g.addColorStop((i+1)/16,i%2?'#959595':'#777')
    }
    c.fillStyle=g
  }else{
    if(s.finish==='satin'||s.finish==='damask')c.rotate(-.52)
    c.fillStyle=c.createPattern(tile(s.finish),'repeat')!
  }
  c.fillRect(-320,-320,640,640)
  c.restore()
}
