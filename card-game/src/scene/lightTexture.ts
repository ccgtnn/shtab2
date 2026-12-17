// Both the summon laboratory and creature preview use additive WebP textures.
export function lightTexture(image:HTMLImageElement,trail=false){
  const canvas=document.createElement('canvas')
  canvas.width=trail?768:512
  canvas.height=trail?256:512
  const ctx=canvas.getContext('2d')!
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(image,0,0,canvas.width,canvas.height)
  // Additive blending on a transparent canvas also accumulates alpha.
  // Preserve premultiplied light while letting the CSS background show through.
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height)
  const rgba=pixels.data
  for(let i=0;i<rgba.length;i+=4){
    const peak=Math.max(rgba[i],rgba[i+1],rgba[i+2])
    rgba[i+3]=peak<=4?0:peak
    if(peak<=4)continue
    const scale=255/peak
    rgba[i]*=scale
    rgba[i+1]*=scale
    rgba[i+2]*=scale
  }
  ctx.putImageData(pixels,0,0)
  return canvas
}
