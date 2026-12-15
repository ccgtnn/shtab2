import type {ArmorSound,Style} from './animation/reaction.ts'

type Output={ctx:AudioContext,mix:AudioNode}
type Choices={guardVoice:Style,breakVoice:Style,armorVolume:number}
type Cue=Exclude<ArmorSound,'absorb'>
type Clip=readonly [offset:number,duration:number]

// Seconds in heroes/armor.mp3. Leave a little lead-in for MP3 pre-echo.
// Resonances and room reflections are rendered offline, once for all devices.
const guard={A:[.054,.686],B:[.794,1.126],C:[1.974,1.106]} as const
const fracture={A:[3.134,.946],B:[4.134,1.146],C:[5.334,1.046]} as const
const body:Clip=[6.434,.326]

export class ArmorAudio {
  private bank?:Promise<AudioBuffer>
  private generation=0
  private fade?:()=>void
  private volume?:GainNode
  private level=1
  private readonly url:string
  constructor(url:string){this.url=url}

  prepare({ctx,mix}:Output){
    if(!this.volume){
      this.volume=ctx.createGain()
      this.volume.gain.value=this.level
      this.volume.connect(mix)
    }
    return this.bank??=fetch(this.url).then(response=>response.arrayBuffer())
      .then(bytes=>ctx.decodeAudioData(bytes))
      .catch(error=>{this.bank=undefined;throw error})
  }
  setVolume(percent:number){
    if(this.level===percent/100)return
    this.level=percent/100
    const node=this.volume
    if(node)node.gain.setTargetAtTime(this.level,node.context.currentTime,.008)
  }
  stop(){
    this.generation++
    this.fade?.()
    this.fade=undefined
  }
  async play(output:Output,cue:Cue,choices:Choices){
    this.stop()
    this.setVolume(choices.armorVolume)
    if(!choices.armorVolume)return
    const id=this.generation
    const clip=cue==='guard'?guard[choices.guardVoice]:fracture[choices.breakVoice]
    const buffer=await this.prepare(output)
    if(id!==this.generation)return
    const {ctx}=output,now=ctx.currentTime
    const voice=ctx.createGain()
    voice.connect(this.volume!)
    const sources:AudioBufferSourceNode[]=[]
    const rate=.973+Math.random()*.054
    function layer([start,length]:Clip,delay:number,level:number){
      const source=ctx.createBufferSource()
      source.buffer=buffer
      source.playbackRate.value=rate
      const gain=ctx.createGain()
      gain.gain.value=level
      source.connect(gain).connect(voice)
      sources.push(source)
      source.onended=()=>{
        sources.splice(sources.indexOf(source),1)
        if(!sources.length)voice.disconnect()
      }
      source.start(now+delay,start,length)
    }
    layer(clip,0,.92)
    if(cue==='pierce')layer(body,.085,.67)
    this.fade=()=>{
      const t=ctx.currentTime
      voice.gain.setTargetAtTime(0,t,.006)
      for(const source of sources)source.stop(t+.03)
    }
  }
}
