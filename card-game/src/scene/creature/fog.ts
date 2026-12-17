// A single seamless density field shared across all portrait sizes.
const smooth=(x:number)=>x*x*(3-2*x)
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
function grid(x:number,y:number,n:number){
  let v=Math.imul(x&(n-1),374761393)+Math.imul(y&(n-1),668265263)+n*137
  v=Math.imul(v^(v>>>13),1274126177)
  return ((v^(v>>>16))>>>0)/4294967296
}
function noise(x:number,y:number,n:number){
  const u=x*n,v=y*n,i=Math.floor(u),j=Math.floor(v)
  const a=smooth(u-i),b=smooth(v-j)
  return mix(mix(grid(i,j,n),grid(i+1,j,n),a),mix(grid(i,j+1,n),grid(i+1,j+1,n),a),b)
}
function cloud(x:number,y:number){
  return .46*noise(x,y,4)+.26*noise(x,y,8)+.15*noise(x,y,16)+
    .08*noise(x,y,32)+.035*noise(x,y,64)+.015*noise(x,y,128)
}
export function fogPixels(n:number){
  const rgba=new Uint8ClampedArray(4*n*n)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=i/(n-1),y=j/(n-1)
    const u=x+.23*(cloud(x,y)-.5)
    const v=y+.32*(cloud(x+.45,y+.19)-.5)
    const density=cloud(u,v)
    const light=Math.min(1,Math.max(0,(density-.24)*1.85+(density-cloud(u-.007,v-.012))*2))
    const at=4*(j*n+i)
    rgba[at]=53+188*light
    rgba[at+1]=78+170*light
    rgba[at+2]=103+152*light
    rgba[at+3]=252*smooth(Math.min(1,Math.max(0,(density-.32)*2.65)))
  }
  return rgba
}
let atlas:HTMLCanvasElement|undefined
const size=256
function texture(){
  if(atlas)return atlas
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=size*2
  const pen=sheet.getContext('2d')!
  const pixels=pen.createImageData(size,size)
  pixels.data.set(fogPixels(size))
  for(const x of [0,size])for(const y of [0,size])pen.putImageData(pixels,x,y)
  atlas=sheet
  return sheet
}
const wrap=(u:number)=>u-Math.floor(u)
export function fogOffset(seconds:number,speed:number,slot:number){
  const t=seconds*speed/100
  return [wrap(.18+slot*.618-t*.038),wrap(.21+slot*.31+t*.009+.018*Math.sin(t*.66+slot)),
    wrap(.63+slot*.37+t*.021),wrap(.48+slot*.71+t*.017)]
}
export function mist(c:CanvasRenderingContext2D,seconds:number,slot:number,speed:number,power:number){
  if(!power)return
  const sheet=texture()
  const [x,y,u,v]=fogOffset(seconds,speed,slot)
  c.globalAlpha=.92*power
  c.drawImage(sheet,x*size,y*size,170,215,-1,-1,2,2)
  c.globalAlpha=.72*power
  c.globalCompositeOperation='screen'
  c.drawImage(sheet,u*size,v*size,116,172,-1,-1,2,2)
}
