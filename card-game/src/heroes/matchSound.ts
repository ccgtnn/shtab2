import type {Cue,Effect} from '../animation/heroMatch.ts'
import type {Style} from '../animation/reaction.ts'

type Output={ctx:AudioContext,mix:AudioNode}
type Clip=readonly [offset:number,length:number]
// Stereo sprite, in seconds. Each cut includes 6 ms of the MP3 guard interval.
const clips={
  entrance:{A:[.054,1.516],B:[1.624,1.636],C:[3.314,1.846]},
  death:{A:[5.214,1.636],B:[6.904,2.146],C:[9.104,2.126]},
  victory:{A:[11.284,2.316],B:[13.654,2.516],C:[16.224,2.646]},
} as const
const accents={entrance:[18.924,.726],death:[19.704,.726],victory:[20.484,.956]} as const
export function accentAt(effect:Effect,voice:Style){
  if(effect==='entrance')return voice==='C'?.816:.96
  if(effect==='death'&&voice==='B')return 1.91
  if(effect==='victory'&&voice==='C')return 1.16
}

export class MatchSound {
  private url:string
  private bank?:Promise<AudioBuffer>
  private output?:Output
  private volume?:GainNode
  private level=1
  private generation=0
  private sources=new Map<AudioBufferSourceNode,GainNode>()
  private current?:{effect:Effect,voice:Style}
  constructor(url:string){this.url=url}
  connect(output:Output|undefined){
    if(!output||this.output)return
    this.output=output
    this.volume=output.ctx.createGain()
    this.volume.gain.value=this.level
    this.volume.connect(output.mix)
  }
  setVolume(percent:number){
    const level=percent/100
    if(level===this.level)return
    this.level=level
    const node=this.volume
    if(node)node.gain.setTargetAtTime(level,node.context.currentTime,.008)
  }
  stop(){
    this.generation++
    this.current=undefined
    for(const [source,node] of this.sources){
      const t=node.context.currentTime
      node.gain.setTargetAtTime(0,t,.006)
      source.stop(t+.032)
    }
    this.sources.clear()
  }
  private async play(parts:[Clip,number][]){
    if(!this.level||!this.output)return
    const {ctx}=this.output,id=this.generation
    this.bank??=fetch(this.url).then(r=>r.arrayBuffer()).then(data=>ctx.decodeAudioData(data))
      .catch(error=>{this.bank=undefined;throw error})
    const buffer=await this.bank
    if(id!==this.generation||!this.level)return
    const now=ctx.currentTime
    for(const [[offset,duration],delay] of parts){
      const node=ctx.createGain(),source=ctx.createBufferSource()
      source.buffer=buffer
      source.connect(node).connect(this.volume!)
      source.onended=()=>{this.sources.delete(source);node.disconnect()}
      this.sources.set(source,node)
      source.start(now+delay,offset,duration)
    }
  }
  preview(effect:Effect,voice:Style){
    this.stop()
    const parts:[Clip,number][]=[[clips[effect][voice],0]]
    const delay=accentAt(effect,voice)
    if(delay!==undefined)parts.push([accents[effect],delay])
    return this.play(parts)
  }
  // Pitch stays natural. Animation time triggers the accent independently of the bed.
  cue({effect,accent}:Cue,voice:Style){
    if(!accent){
      this.stop()
      this.current={effect,voice}
      return this.play([[clips[effect][voice],0]])
    }
    if(this.current?.effect!==effect||accentAt(effect,this.current.voice)===undefined)return
    this.current=undefined
    return this.play([[accents[effect],0]])
  }
}
