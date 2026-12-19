export function stormCards(clouds:HTMLCanvasElement[],streak:HTMLImageElement,orb:HTMLImageElement,ring:HTMLImageElement,flash:HTMLImageElement){
  const illustrations:Partial<Record<'bolt'|'tempest'|'judgment',HTMLCanvasElement>>={}
  for(const kind of ['bolt','judgment','tempest'] as const){
    const plate=document.createElement('canvas')
    plate.width=plate.height=512
    const c=plate.getContext('2d')!
    c.fillStyle=kind==='judgment'?'#230d39':'#081431';c.fillRect(0,0,512,512)
    if(kind==='tempest')c.drawImage(clouds[0],-140,-80,790,420)
    c.globalCompositeOperation='lighter'
    if(kind==='bolt')c.drawImage(flash,92,101,340,340)
    if(kind==='judgment'){
      c.drawImage(ring,6,-50,500,500)
      c.drawImage(orb,80,25,350,350)
    }
    for(const tilt of kind==='tempest'?[-.53,0,.53]:[kind==='bolt'?.55:0]){
      c.save();c.translate(kind==='bolt'?401:256,kind==='tempest'?140:kind==='bolt'?20:190)
      c.rotate(Math.PI/2+tilt)
      c.drawImage(streak,-35,-120,kind==='bolt'?620:390,240)
      c.restore()
    }
    illustrations[kind]=plate
  }
  return illustrations
}
