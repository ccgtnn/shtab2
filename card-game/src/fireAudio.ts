import type {FireCue,Shot} from './animation/fire.ts'
import type {FireKind} from './animation/firePath.ts'

type Layer={sample:string,offsetMs:number,gain:number}
export type FireMix=Record<FireKind,{contactMs:number,layers:Layer[]}>
type Voice={source:AudioBufferSourceNode,gain:GainNode,id:number}

export class FireAudio{
  private mix:FireMix
  private ctx?:AudioContext
  private bus?:AudioNode
  private buffers=new Map<string,AudioBuffer>()
  private voices=new Set<Voice>()
  private loading?:Promise<void>
  sample(name:string){return this.buffers.get(name)}
  constructor(mix:FireMix){this.mix=mix}
  connect(ctx:AudioContext,bus:AudioNode,base:string){
    if(this.loading)return this.loading
    this.ctx=ctx
    this.bus=bus
    const names=new Set(Object.values(this.mix).flatMap(m=>m.layers.map(l=>l.sample)))
    this.loading=Promise.all([...names].map(async name=>{
      try{
        const response=await fetch(base+'audio/fire/'+name+'.mp3')
        if(response.ok)this.buffers.set(name,await ctx.decodeAudioData(await response.arrayBuffer()))
      }catch{
        // A missing stem must not invalidate the cast or replay late.
      }
    })).then(()=>{})
    return this.loading
  }
  private release(v:Voice,stop:boolean){
    if(!this.voices.delete(v))return
    v.source.onended=null
    if(stop)v.source.stop()
    v.source.disconnect()
    v.gain.disconnect()
  }
  stop(id?:number){
    for(const v of this.voices)if(id===undefined||id===v.id)this.release(v,true)
  }
  rushAt(kind:FireKind){
    return this.mix[kind].layers.find(l=>l.sample==='rush')!.offsetMs
  }
  cue({id,kind}:Pick<Shot,'id'|'kind'>,event:FireCue,speed:number,level=1,actionMs?:number){
    if(event==='cancel')return this.stop(id)
    const {ctx,bus}=this
    if(!level||!ctx||!bus||ctx.state!=='running')return
    const {contactMs,layers}=this.mix[kind],now=ctx.currentTime
    for(const {sample,offsetMs,gain:volume} of layers){
      const phase=offsetMs===0?'start':offsetMs<contactMs?'rush':'contact'
      const buffer=this.buffers.get(sample)
      if(phase!==event||!buffer)continue
      const source=ctx.createBufferSource(),gain=ctx.createGain()
      source.buffer=buffer
      gain.gain.value=volume*level
      source.connect(gain).connect(bus)
      const voice={source,gain,id}
      this.voices.add(voice)
      source.onended=()=>this.release(voice,false)
      // Preserve pitch. Resolve the small offsets against the actual collision.
      const delay=event==='rush'&&actionMs!==undefined?offsetMs*actionMs/contactMs:Math.max(0,offsetMs-contactMs)
      source.start(now+delay/(1000*speed))
    }
  }
}
