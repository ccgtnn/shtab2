import type { DeathKind } from './animation/death'
import type { Hit } from './animation/arena'

// Noise sweep, body pitch multiplier and resonant partials in Hz.
const timbres={
  flesh:{start:1150,end:230,length:.072,body:.89,partials:[]},
  metal:{start:8100,end:3300,length:.042,body:1.15,partials:[1540,2490,4110]},
  stone:{start:2400,end:310,length:.145,body:.62,partials:[]},
  shield:{start:5100,end:5100,length:.024,body:1.6,partials:[1340,2685,4080,5560]},
}
let bus:WaveShaperNode|undefined
let audio:AudioContext|undefined
let noise:AudioBuffer|undefined
const active=new Set<AudioScheduledSourceNode>()
export function unlock(){
  if(!window.AudioContext)return
  audio??=new AudioContext()
  if(!bus){
    // Shared soft ceiling without look-ahead delay.
    bus=audio.createWaveShaper()
    bus.curve=Float32Array.from({length:2049},(_,i)=>.84*Math.tanh((i-1024)/900))
    bus.connect(audio.destination)
  }
  if(audio.state==='suspended')void audio.resume()
}
export function silence(){
  for(const source of active)source.stop()
  active.clear()
}

function envelope(ctx:AudioContext,mix:AudioNode,t:number,source:AudioScheduledSourceNode,output:AudioNode,volume:number,peak:number,end:number){
  const gain=ctx.createGain()
  gain.gain.setValueAtTime(0,t)
  gain.gain.linearRampToValueAtTime(volume,t+peak)
  gain.gain.exponentialRampToValueAtTime(.0001,t+end)
  output.connect(gain).connect(mix)
  active.add(source)
  source.onended=()=>active.delete(source)
  source.start(t)
  source.stop(t+end)
}

// Only the arena triggers sounds. Web Audio shapes the short one-shot envelopes.
export function play(hit:Hit,impact:boolean){
  if(!audio||!bus||audio.state!=='running')return
  const ctx=audio, mix=bus, t=ctx.currentTime
  const {decay,dash}=hit.params
  const variation=impact ? .96+Math.random()*.08:1
  const pitch=hit.params.pitch*variation
  const tone=timbres[hit.material]
  if(!noise){
    noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.4),ctx.sampleRate)
    const samples=noise.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  }
  const air=ctx.createBufferSource(), band=ctx.createBiquadFilter()
  air.buffer=noise
  band.type='bandpass'
  band.frequency.setValueAtTime(impact?tone.start*variation:pitch*4,t)
  const length=impact ? tone.length:dash/1000
  band.frequency.exponentialRampToValueAtTime(impact?tone.end*variation:pitch*17,t+length)
  const attack=hit.material==='shield' ? .16:.33
  envelope(ctx,mix,t,air,air.connect(band),impact ? attack:.12,impact ? .002:length*.62,length)
  if(!impact)return
  const glass=hit.material==='shield'
  tone.partials.forEach((hz,i)=>{
    const ring=ctx.createOscillator()
    // Fixed glass modes with faster damping of the upper partials.
    const duration=glass?(.32+decay)/(1+i*.34):.17+decay*.55
    const frequency=hz*variation*(glass?1+(pitch-135)*.001:1)
    ring.frequency.setValueAtTime(frequency,t)
    const gain=glass ? .095+decay*.31:.135
    envelope(ctx,mix,t,ring,ring,gain/(1+i*.65),glass ? .001:.002,duration)
  })
  if(hit.material==='stone'){
    const grit=ctx.createBufferSource()
    grit.buffer=noise
    grit.playbackRate.value=.68*variation
    const filter=ctx.createBiquadFilter()
    filter.type='lowpass'
    filter.frequency.value=1700
    envelope(ctx,mix,t,grit,grit.connect(filter),.48,.014,.19)
  }
  const base=pitch*tone.body
  const body=ctx.createOscillator()
  if(glass){
    body.frequency.setValueAtTime(base,t)
    envelope(ctx,mix,t,body,body,.035+decay*.1,.003,decay)
    return
  }
  body.type='triangle'
  body.frequency.setValueAtTime(base*3,t)
  body.frequency.exponentialRampToValueAtTime(base,t+.022)
  body.frequency.exponentialRampToValueAtTime(base*.43,t+decay)
  envelope(ctx,mix,t,body,body,.21+decay*.4,.003,decay)
}

const endings={
  break:{band:3100,end:490,length:.12,tones:[304,937],gain:.27},
  burn:{band:680,end:2900,length:.36,tones:[174],gain:.36},
  mist:{band:2400,end:4100,length:.27,tones:[831,1246,1661],gain:.09},
}
export function playDeath(kind:DeathKind){
  if(!audio||!noise||!bus||audio.state!=='running')return
  const ctx=audio,mix=bus,t=ctx.currentTime
  const sound=endings[kind]
  const air=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
  air.buffer=noise
  filter.type='bandpass'
  filter.frequency.setValueAtTime(sound.band,t)
  filter.frequency.exponentialRampToValueAtTime(sound.end,t+sound.length)
  envelope(ctx,mix,t,air,air.connect(filter),sound.gain,kind==='break' ? .002:.04,sound.length)
  sound.tones.forEach((hz,i)=>{
    const ring=ctx.createOscillator()
    ring.type=kind==='break'?'triangle':'sine'
    ring.frequency.setValueAtTime(hz,t)
    ring.frequency.exponentialRampToValueAtTime(hz*(kind==='mist'?1.18:.53),t+sound.length)
    envelope(ctx,mix,t,ring,ring,.063/(1+i),kind==='mist' ? .045:.004,sound.length+.08)
  })
}
