// Share decoded recordings, never volume, playback position or cancellation state.
const recordings=new WeakMap<AudioContext,Map<string,Promise<AudioBuffer>>>()

export function audioBuffer(ctx:AudioContext,url:string){
  let cache=recordings.get(ctx)
  if(!cache){
    cache=new Map()
    recordings.set(ctx,cache)
  }
  const existing=cache.get(url)
  if(existing)return existing
  const pending=fetch(url,{signal:AbortSignal.timeout?.(8000)})
    .then(response=>{
      if(!response.ok)throw Error('Audio HTTP '+response.status)
      return response.arrayBuffer()
    })
    .then(bytes=>ctx.decodeAudioData(bytes))
  cache.set(url,pending)
  pending.catch(()=>cache.delete(url))
  return pending
}
