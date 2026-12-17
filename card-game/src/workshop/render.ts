import { boxes, wrap, type Kind } from './layout.ts'

export type Face = {
  kind:Kind, legend:boolean, color:string, title:string, description:string,
  cost:number, attack:number, health:number
}
export type Textures = Record<'silver'|'gold'|'mana'|'health'|'attack'|'legend'|'spell'|'weapon',HTMLImageElement>
export function cardSurface(mini:boolean){
  const canvas=document.createElement('canvas')
  const scale=mini?1:2
  canvas.width=348*scale
  canvas.height=528*scale
  const ctx=canvas.getContext('2d')!
  ctx.setTransform(scale,0,0,scale,24*scale,48*scale)
  return ctx
}

export const colors={'Бирюзовый':'#48e1de','Багровый':'#ff4769','Фиолетовый':'#bb8aff'}
export async function loadFrames(load:(file:string)=>Promise<HTMLImageElement>){
  const names=['silver','gold','mana','attack','health','legend','spell','weapon'] as const
  return Object.fromEntries(await Promise.all(names.map(async key=>
    [key,await load('cards/'+key+'.webp')]))) as Textures
}

export const labels={creature:'Существо',spell:'Заклинание',weapon:'Оружие'}

// Tint only the ornament's alpha mask. Reuse the result for both metals and the hand.
export function ornament(image:HTMLImageElement,color:string){
  const layer=document.createElement('canvas')
  layer.width=image.naturalWidth
  layer.height=image.naturalHeight
  const ctx=layer.getContext('2d')!
  ctx.drawImage(image,0,0)
  ctx.globalCompositeOperation='source-in'
  ctx.fillStyle=color
  ctx.fillRect(0,0,layer.width,layer.height)
  return layer
}

type PrintedFace=Omit<Face,'cost'> & {discounted?:boolean,cost:number|'—'}
function lettering(ctx:CanvasRenderingContext2D,face:PrintedFace){
  const measure=(s:string)=>ctx.measureText(s).width
  ctx.shadowColor='#000'
  ctx.shadowBlur=5
  ctx.fillStyle='#fff'
  let size=21
  const title=face.title.toUpperCase()
  while(size>13){
    ctx.font='bold '+size+'px Arial, sans-serif'
    if(wrap(title,246,measure).length<=2) break
    size--
  }
  const lines=wrap(title,246,measure)
  lines.forEach((line,i)=>ctx.fillText(line,150,271-(lines.length-1-i)*23,246))
  ctx.fillStyle=face.color
  ctx.font='bold 16px Arial, sans-serif'
  ctx.fillText(labels[face.kind],150,294)
  ctx.strokeStyle=face.color
  ctx.lineWidth=1
  ctx.beginPath()
  ctx.moveTo(36,309)
  ctx.lineTo(140,309)
  ctx.lineTo(150,313)
  ctx.lineTo(160,309)
  ctx.lineTo(264,309)
  ctx.stroke()
  ctx.fillRect(148,306,4,4)
  ctx.fillStyle='#f5fafb'
  for(let px=16;px>=11;px--){
    ctx.font=px+'px Arial, sans-serif'
    const body=wrap(face.description,222,measure)
    const leading=px+3
    if(body.length*leading>92 && px>11) continue
    body.forEach((line,i)=>ctx.fillText(line,150,362+(i-(body.length-1)/2)*leading,222))
    break
  }
}

// Caller sets the transform for a 300 × 456 body, with 24/48/24/24 bleed.
export function drawCard(ctx:CanvasRenderingContext2D,face:PrintedFace,art:HTMLImageElement|HTMLCanvasElement,
  textures:Textures,pattern:HTMLCanvasElement|undefined,mini=false){
  ctx.save()
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(4,4,292,448,14)
  ctx.clip()
  ctx.fillStyle='#07161c'
  ctx.fillRect(0,0,300,456)
  const aw='naturalWidth' in art?art.naturalWidth:art.width
  const ah='naturalHeight' in art?art.naturalHeight:art.height
  const scale=Math.max(300/aw,456/ah)
  const w=scale*aw, h=scale*ah
  ctx.drawImage(art,(300-w)/2,(456-h)*.35,w,h)
  if(!mini){
    const shade=ctx.createLinearGradient(0,166,0,456)
    shade.addColorStop(0,'rgba(0,12,17,0)')
    shade.addColorStop(.36,'rgba(0,12,17,.88)')
    shade.addColorStop(.62,'#031319')
    ctx.fillStyle=shade
    ctx.fillRect(0,166,300,290)
  }
  ctx.restore()
  ctx.drawImage(face.legend?textures.gold:textures.silver,0,0,300,456)
  ctx.strokeStyle=face.color
  ctx.lineWidth=mini?5:2
  ctx.beginPath()
  ctx.roundRect(11,11,278,434,10)
  ctx.stroke()
  if(pattern){
    if(face.kind==='spell') ctx.drawImage(pattern,12,12,276,432)
    if(face.kind==='weapon') ctx.drawImage(pattern,10,9,280,438)
  }
  if(!mini) lettering(ctx,face)
  if(face.legend) ctx.drawImage(textures.legend,...boxes.legend)
  function gem(key:'mana'|'attack'|'health',value:number|'—'){
    const [x,y,width,height]=boxes[key]
    ctx.drawImage(textures[key],x,y,width,height)
    const cx=x+width/2, cy=y+height/2+2
    ctx.font='900 '+(mini?55:45)+'px Arial, sans-serif'
    ctx.lineJoin='round'
    ctx.lineWidth=mini?10:6
    ctx.strokeStyle='#080911'
    ctx.fillStyle=key==='mana'&&face.discounted?'#75ff9d':'#fff'
    ctx.strokeText(String(value),cx,cy,52)
    ctx.fillText(String(value),cx,cy,52)
  }
  gem('mana',face.cost)
  if(face.kind==='creature'){
    gem('attack',face.attack)
    gem('health',face.health)
  }
  ctx.restore()
}
