type Pen=CanvasRenderingContext2D
type Metal='steel'|'gold'

// Draw the chased metal once, into the shield layer behind the portrait.
export function forge(c:Pen,path:Path2D,metal:Metal){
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
}
