// Both sprites have the same 760 × 900 source crop. The lip sits under
// the portrait at 90%, the smallest size allowed by the workshop.
export const shieldBox={x:-189,y:-220,width:378,height:440} as const
type Metal='steel'|'gold'
const frames=new Map<Metal,HTMLImageElement>()
let loading:Promise<void>|undefined

async function prepare(){
  const files=await Promise.all([import('./guard-steel.webp?inline'),import('./guard-gold.webp?inline')])
  await Promise.all(files.map(async(file,index)=>{
    const image=new Image()
    image.src=file.default
    await image.decode()
    frames.set(index?'gold':'steel',image)
  }))
}

export function loadGuardFrames(){
  // Keep the vector outline available on browsers that fail to decode WebP.
  return loading??=prepare().catch(()=>{loading=undefined})
}

export function drawGuardFrame(c:CanvasRenderingContext2D,metal:Metal){
  const image=frames.get(metal)
  if(!image)return false
  const {x,y,width,height}=shieldBox
  // Fill the opening behind the face for enlarged workshop shields.
  c.fillStyle=metal==='gold'?'#673815':'#39383b'
  c.beginPath()
  c.arc(0,0,154,0,Math.PI*2)
  c.fill()
  c.drawImage(image,x,y,width,height)
  return true
}
