type Pen=CanvasRenderingContext2D
type Metal='steel'|'gold'

// Draw the chased metal once, into the shield layer behind the portrait.
export function forge(c:Pen,path:Path2D,metal:Metal,crested:boolean){
  const gold=metal==='gold'
  const [dark,low,mid,high,white]=gold?
    ['#260e08','#743609','#d68a21','#ffdb71','#fffbd1']:
    ['#061226','#233b5b','#6389ad','#bde2ff','#fff']
  const gradient=(colors:string[],vertical=false)=>{
    const g=vertical?c.createLinearGradient(0,-212,0,214):c.createLinearGradient(-180,-75,180,75)
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
    return g
  }
  const edge=gradient([high,white,mid,low,high,white,mid,low,white,high,low,high])
  const plane=gradient([white,mid,low,high,mid,dark,low,high],true)
  const line=(shape:Path2D,width:number,color:string|CanvasGradient)=>{
    c.strokeStyle=color
    c.lineWidth=width
    c.stroke(shape)
  }
  line(path,9,'#040711ea')
  c.save()
  c.clip(path)
  line(path,45,dark)
  line(path,40,plane)
  line(path,35,low)
  line(path,29,dark)
  line(path,23,edge)
  line(path,10,plane)
  line(path,4,edge)
  c.restore()
  if(!crested)return

  function plate(d:string,fill:string|CanvasGradient,outline=dark,width=3){
    const p=new Path2D(d)
    c.fillStyle=fill
    c.fill(p)
    line(p,width,outline)
  }
  for(const sign of [-1,1]){
    c.save()
    c.scale(sign,1)
    // Back-swept pauldrons lock the upper rail into the side flutes.
    plate('M15 -194 Q115 -141 186 -156 L173 -81 L147 -111 L92 -134Z',plane)
    plate('M68 -166 Q141 -134 186 -156 L147 -111Z',mid)
    plate('M68 -166 Q141 -134 186 -156 L151 -136Z',high,white,1.5)
    plate('M186 -156 L173 -81 L157 -118Z',low)
    plate('M177 -135 L161 -31 L174 28 L188 -78Z',plane)
    plate('M177 -123 L174 -10 L164 -36Z',high,mid,1)
    plate('M37 -188 L135 -134 L61 -153 L14 -168Z',edge)
    line(new Path2D('M32 -181 L92 -151'),3,dark)
    plate('M151 -146 L163 -133 L150 -120 L137 -134Z',high)
    plate('M150 -140 L157 -133 L150 -126 L143 -133Z',low,mid,1)
    plate('M0 213 L64 151 L0 178Z',plane)
    line(new Path2D('M0 206 L43 167'),3,high)
    c.restore()
  }
  // A cut stone with a pale table and a shaded pavilion.
  plate('M0 -216 L47 -181 L0 -147 L-47 -181Z',edge,dark,5)
  plate('M0 -207 L32 -181 L0 -155 L-32 -181Z',gold?'#912608':'#084677',dark,4)
  plate('M-29 -181 L0 -204 L26 -183 L0 -176Z',gold?'#ffd352':'#69edff',high,1)
  plate('M-29 -181 L0 -176 L0 -157Z',gold?'#ff7309':'#008cd6',dark,.8)
  plate('M-15 -185 L0 -198 L12 -186 L0 -181Z','#fffde0',white,1)
}
