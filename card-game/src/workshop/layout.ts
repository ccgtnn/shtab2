import { handArea } from '../animation/handLayout.ts'

export const kinds = ['creature','spell','weapon'] as const
export type Kind = typeof kinds[number]
export const gallery = [false,true].flatMap(legend=>kinds.map(kind=>({kind,legend})))
// Body origin (0,0). Reserve space for gem tips and the astrolabe.
export const boxes = {
  legend:[57,-43,186,186*1000/2464],
  mana:[-23,-21,84,76], attack:[-20,400,76,77], health:[246,404,74,70],
} as const

export function miniSize(w:number,h:number){
  const slot=handArea(w,h,true,5)
  const scale=Math.min(slot.width/348,slot.height/528)
  return {width:348*scale,height:528*scale}
}

const dangling=/^(?:а|в|во|и|из|к|на|не|но|о|от|по|с|со|у|за|до|для|или|при|без|под|боевой|предсмертный|[+−-]?\d+)$/i

// Minimize line count first, then raggedness. Measure each word once per size.
export function wrap(text:string,width:number,measure:(s:string)=>number){
  if(!text.trim())return []
  const words=text.trim().split(/\s+/),n=words.length
  const space=measure(' '),sizes=words.map(word=>measure(word))
  const cost=[0],rows=[0],previous:number[]=[]
  for(let end=1;end<=n;end++){
    let length=0
    rows[end]=Infinity
    for(let start=end-1;start>=0;start--){
      length+=sizes[start]+(start===end-1?0:space)
      if(start<end-1&&length>width)break
      const count=rows[start]+1
      if(count>rows[end])continue
      const awkward=start>0&&(dangling.test(words[start-1])||words[start]==='·')
      const score=cost[start]+(width-length)**2+(awkward?width**2:0)
      if(count<rows[end]||score<cost[end]){
        cost[end]=score
        rows[end]=count
        previous[end]=start
      }
    }
  }
  const lines:string[]=[]
  for(let end=n;end;end=previous[end])lines.push(words.slice(previous[end],end).join(' '))
  return lines.reverse()
}
