import type {SummonTable,Arrival} from '../animation/summon'

const fire=['rush','kindle','flare','descent','boom','fracture','stones','embers'] as const
const storm=['charge','arc','crack','close','roll','wind','distant'] as const
const paths=[...fire.map(name=>({name,path:'fire/'+name})),...storm.map(name=>({name,path:'storm/'+name}))]
type Clip=typeof paths[number]['name']
export class SummonAudio {
  private context?:AudioContext
  private buffers=new Map<Clip,AudioBuffer>()
  private voices=new Set<AudioScheduledSourceNode>()
  private data=new Map<Clip,Promise<ArrayBuffer|undefined>>()
  private external?: (name:string)=>AudioBuffer|undefined
  private output?:AudioNode
  constructor(external?:(name:string)=>AudioBuffer|undefined){
    this.external=external
    if(!external)for(const {name,path} of paths){
      this.data.set(name,fetch(import.meta.env.BASE_URL+'audio/'+path+'.mp3')
        .then(r=>r.arrayBuffer()).catch(()=>undefined))
    }
  }
  attach(ctx:AudioContext,output:AudioNode){this.context=ctx;this.output=output}
  enabled=true
  speed=1
  unlock(){
    if(!this.enabled||!window.AudioContext)return
    if(!this.context){
      const ctx=this.context=new AudioContext()
      for(const [key,data] of this.data){
        void data.then(async bytes=>{
          if(bytes)this.buffers.set(key,await ctx.decodeAudioData(bytes))
        }).catch(()=>{})
      }
    }
    if(this.context.state==='suspended')void this.context.resume()
  }
  stop(){
    for(const voice of this.voices)voice.stop()
    this.voices.clear()
  }
  private play(key:Clip,gain:number,rate:number,length:number){
    const ctx=this.context,buffer=this.external?.(key)??this.buffers.get(key)
    if(!ctx||!this.enabled||document.hidden)return
    const source=ctx.createBufferSource(),volume=ctx.createGain()
    const start=ctx.currentTime
    if(buffer)source.buffer=buffer
    else{
      // A short soft cue while the first pointer gesture unlocks the decoder.
      const tone=ctx.createOscillator()
      tone.frequency.setValueAtTime(410*rate,start)
      tone.frequency.exponentialRampToValueAtTime(510*rate,start+.07)
      tone.connect(volume)
      tone.start()
      tone.stop(start+.08)
      gain*=.18
      length=.08
    }
    volume.connect(this.output??ctx.destination)
    volume.gain.setValueAtTime(0,start)
    volume.gain.linearRampToValueAtTime(gain,start+.012)
    volume.gain.exponentialRampToValueAtTime(.0001,start+length)
    if(!buffer)return
    source.playbackRate.value=rate
    source.connect(volume)
    this.voices.add(source)
    source.onended=()=>this.voices.delete(source)
    source.start()
    source.stop(start+length)
  }
  land(mass:number){
    if(!mass)return this.play('kindle',.17,1.8,.18)
    this.sweep(145,68-mass*11,.13+mass*.07,.09+mass*.055)
    this.play('boom',.12+mass*.12,1.64-mass*.27,.21+mass*.21)
    if(mass>=2)this.play('stones',.08*mass,1.6-mass*.22,.52)
  }
  private sweep(from:number,to:number,duration:number,gain:number,pan=0){
    const ctx=this.context
    if(!ctx||!this.enabled||document.hidden)return
    const tone=ctx.createOscillator(),amp=ctx.createGain(),stereo=ctx.createStereoPanner()
    const now=ctx.currentTime
    tone.frequency.setValueAtTime(from,now)
    tone.frequency.exponentialRampToValueAtTime(to,now+duration)
    amp.gain.setValueAtTime(0,now)
    amp.gain.linearRampToValueAtTime(gain,now+duration*(from>to ? .04:.68))
    amp.gain.exponentialRampToValueAtTime(.0001,now+duration)
    stereo.pan.setValueAtTime(pan,now)
    stereo.pan.linearRampToValueAtTime(-pan,now+duration)
    tone.connect(amp).connect(stereo).connect(this.output??ctx.destination)
    this.voices.add(tone)
    tone.onended=()=>this.voices.delete(tone)
    tone.start()
    tone.stop(now+duration)
  }
  cue(event:Parameters<NonNullable<SummonTable['onSound']>>[0],a?:Arrival){
    const variant=a?.variant
    const seconds=(a?.duration??1000)/1000/this.speed
    const rate=Math.sqrt(this.speed)
    switch(event){
      case 'lift':return this.play('rush',.35,1.55,.32)
      case 'shift':return this.play('kindle',.22,2,.14)
      case 'cancel':return this.play('rush',.25,.8,.42)
      case 'A':return this.play('flare',.38,1.3*rate,.82)
      case 'B':return this.play('descent',.52,1.65*rate,.65)
      case 'C':return this.play('fracture',.55,1.4*rate,.72)
      case 'intro':{
        const length=(a?.intro??380)/1000/this.speed
        this.sweep(196,784,length,.11,-.45)
        this.sweep(294,1176,length,.057,.45)
        return this.play('rush',.25,rate,length)
      }
      case 'D':
        this.play('wind',.5,rate,seconds)
        return this.play('descent',.6,1.3*rate,seconds*.65)
      case 'E':
        this.sweep(53,81,seconds*.81,.24,-.85)
        this.sweep(55,83,seconds*.81,.2,.85)
        return this.play('distant',.4,.74*rate,seconds)
      case 'F':return this.play('kindle',.58,rate,seconds*.56)
      case 'ignite':return this.play('flare',.61,rate,seconds*.82)
      case 'M':return this.play('charge',.44,rate,seconds*.56)
      case 'strike':
        this.play('arc',.54,rate,seconds*.55)
        return this.play('crack',.65,rate,.31)
      case 'impact':
        if(variant==='D'){
          this.sweep(128,32,.58,.45)
          this.play('boom',.75,.81*rate,1.9)
          this.play('stones',.58,rate,.95)
          return this.play('roll',.5,.82*rate,2.6)
        }
        if(variant==='E'){
          this.sweep(300,44,.45,.29)
          return this.play('fracture',.65,1.4*rate,.87)
        }
        if(variant==='F'){
          this.play('boom',.48,1.43*rate,.66)
          return this.play('embers',.6,rate,1.8)
        }
        if(variant==='M'){
          this.play('crack',.59,1.26*rate,.28)
          return this.play('close',.73,rate,1.45)
        }
        if(variant==='B'){
          this.play('boom',.74,.92*rate,1.6)
          this.play('stones',.52,rate,.76)
        }else if(variant==='C')this.play('boom',.45,1.55*rate,.68)
        else this.play('kindle',.34,1.23*rate,.54)
    }
  }
}
