import type {Cue,Strike} from './animation/magic.ts'

export type Mix={keys:string[],times:number[],profiles:number[][]}
type Layer='wind'|'distant'|'charge'|'arc'|'crack'|'close'|'roll'
export type BoltVoice='dry'|'body'|'double'
type Channel={second:boolean,volume:number,levels?:number[],profile?:'balance'|'near'|'far',boltVoice:BoltVoice}
type Voice={second?:boolean,source:AudioScheduledSourceNode,gain:GainNode,key:string,preview:boolean}
export const percent=(v:number)=>Number.isFinite(v)?Math.min(100,Math.max(0,Math.round(v))):0

export class StormMixer{
  readonly mix:Mix
  readonly levels=new Map<string,number>()
  private buffers=new Map<string,AudioBuffer>()
  private voices=new Set<Voice>()
  private ctx?:AudioContext
  private bus?:AudioNode
  private loading?:Promise<void>
  private generation=0
  private launch=0
  private decoded=false
  boltVoice:BoltVoice='double'
  sample(name:string){return this.buffers.get(name)}
  constructor(mix:Mix){
    this.mix=mix
    this.profile(0)
  }
  connect(ctx:AudioContext,bus:AudioNode,base:string){
    if(this.loading)return this.loading
    this.ctx=ctx
    this.bus=bus
    this.loading=Promise.all(this.mix.keys.map(async key=>{
      try{
        const response=await fetch(base+'audio/storm/'+key+'.mp3')
        if(!response.ok)return
        this.buffers.set(key,await ctx.decodeAudioData(await response.arrayBuffer()))
      }catch{
        // Failed layers stay silent. Never replay a cue when decoding finishes.
      }
    })).then(()=>{this.decoded=true})
    return this.loading
  }
  // Defer the first launch, never individual layers of an already-running spell.
  beforeCast(start:()=>void,extra?:Promise<void>){
    const ticket=++this.launch
    if(!extra&&(!this.ctx||(this.decoded&&this.ctx.state==='running')))return start()
    const resume=this.ctx?.state==='suspended'?this.ctx.resume().catch(()=>{}):undefined
    return Promise.all([extra??this.loading,resume]).then(()=>{
      if(ticket===this.launch)start()
    })
  }
  profile(index:number){
    const values=this.mix.profiles[index]??this.mix.profiles[0]
    this.mix.keys.forEach((key,i)=>this.set(key,values[i]))
  }
  set(key:string,value:number){
    if(!this.mix.keys.includes(key))return
    const level=percent(value)
    this.levels.set(key,level)
    for(const v of this.voices)if(v.key===key&&v.second===undefined)v.gain.gain.value=.87*level/100
  }
  private release(v:Voice,stop:boolean){
    if(!this.voices.delete(v))return
    v.source.onended=null
    if(stop)v.source.stop()
    v.source.disconnect()
    v.gain.disconnect()
  }
  stop(previewOnly=false){
    this.generation++
    if(!previewOnly)this.launch++
    for(const v of this.voices)if(!previewOnly||v.preview)this.release(v,true)
  }
  private level(key:string,channel?:Channel){
    const i=this.mix.keys.indexOf(key)
    if(!channel)return this.levels.get(key)??0
    const levels=channel.profile?this.mix.profiles[{balance:0,near:1,far:2}[channel.profile]]:channel.levels
    return (levels?.[i]??this.mix.profiles[0][i]??0)*channel.volume/100
  }
  stopActions(){
    for(const v of this.voices)if(v.second!==undefined)this.release(v,true)
  }
  private play(key:string,time:number,preview=false,rate=1,channel?:Channel){
    const ctx=this.ctx,buffer=this.buffers.get(key)
    if(!ctx||!this.bus||!buffer||ctx.state!=='running')return
    // Replace long tails on recast. Allow brief sparks to overlap.
    const limit=key==='crack'?4:key==='arc'?2:1
    const previous=[...this.voices].filter(v=>v.key===key&&v.preview===preview&&v.second===channel?.second)
    if(previous.length>=limit)this.release(previous[0],true)
    const source=ctx.createBufferSource(),gain=ctx.createGain()
    source.buffer=buffer
    source.playbackRate.value=rate
    gain.gain.value=.87*this.level(key,channel)/100
    source.connect(gain).connect(this.bus)
    const v={source,gain,key,preview,second:channel?.second}
    this.voices.add(v)
    source.onended=()=>this.release(v,false)
    source.start(time)
  }
  async preview(solo?:string){
    this.stop(true)
    const generation=this.generation
    await this.loading
    if(generation!==this.generation||!this.ctx)return
    const now=this.ctx.currentTime
    this.mix.keys.forEach((key,i)=>{
      if(!solo||solo===key)this.play(key,now+(solo?0:this.mix.times[i]),true)
    })
  }
  cue(cue:Cue){
    const now=this.ctx?.currentTime??0
    if(cue==='begin'){
      this.stop()
      this.play('wind',now)
      this.play('distant',now)
    }else if(cue==='shortCharge')this.play('charge',now,false,1.75)
    else this.play(cue,now)
  }
  actionCharge(spell:Strike|undefined,ms:number,channel:Channel){
    if(!channel.volume||spell==='spark')return
    const now=this.ctx?.currentTime??0
    if(spell==='tempest'){
      const at=(name:Layer)=>this.mix.times[this.mix.keys.indexOf(name)]
      for(const key of ['wind','distant','charge','arc'] as const)
        this.play(key,now+at(key)/at('crack')*ms/1000,false,1,channel)
    }else this.play('charge',now,false,spell==='judgment'?1:1.75,channel)
  }
  private thump(now:number,channel?:Channel){
    const ctx=this.ctx
    if(!ctx||!this.bus||ctx.state!=='running')return
    // A short pitched body under the crack, without a thunder sample.
    const source=ctx.createOscillator(),gain=ctx.createGain()
    source.frequency.setValueAtTime(165,now)
    source.frequency.exponentialRampToValueAtTime(68,now+.078)
    const peak=.005*this.level('crack',channel)
    gain.gain.setValueAtTime(0,now)
    gain.gain.linearRampToValueAtTime(peak,now+.003)
    gain.gain.linearRampToValueAtTime(0,now+.085)
    source.connect(gain).connect(this.bus)
    const v={source,gain,key:'body',preview:false,second:channel?.second}
    this.voices.add(v)
    source.onended=()=>this.release(v,false)
    source.start(now)
    source.stop(now+.09)
  }
  contact(spell:Strike|undefined,index:number,channel?:Channel){
    if(channel?.volume===0)return
    const now=this.ctx?.currentTime??0
    const play=(key:Layer,delay=0,rate=1)=>this.play(key,now+delay,false,rate,channel)
    if(!spell){
      const pitch=[1,.96,1.04,.99,1.07][index]??1
      play('arc',0,1.56*pitch)
      play('crack',0,1.24*pitch)
      return
    }
    if(index!==0)return
    if(spell==='bolt'){
      play('crack',0,1.28)
      play('arc',0,1.53)
      const voice=channel?.boltVoice??this.boltVoice
      if(voice==='body')this.thump(now,channel)
      if(voice==='double'){
        play('crack',.068,1.12)
        play('arc',.068,1.8)
      }
      return
    }
    play('crack')
    if(spell==='spark')return
    const at=(key:Layer)=>this.mix.times[this.mix.keys.indexOf(key)]
    play('close',at('close')-at('crack'))
    play('roll',at('roll')-at('crack'))
  }
}
