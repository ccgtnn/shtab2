import type { Hit } from './animation/arena'

// Noise sweep, body pitch multiplier and resonant partials in Hz.
const timbres={
  flesh:{start:1150,end:230,length:.072,body:.89,partials:[]},
  metal:{start:8100,end:3300,length:.042,body:1.15,partials:[1540,2490,4110]},
  stone:{start:2400,end:310,length:.145,body:.62,partials:[]},
  shield:{start:4200,end:710,length:.09,body:1,partials:[490,735]},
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

// Only the arena triggers sounds. Web Audio shapes the short one-shot envelopes.
export function play(hit:Hit,impact:boolean){
  if(!audio||!bus||audio.state!=='running')return
  const ctx=audio, mix=bus, t=ctx.currentTime
  const {decay,dash}=hit.params
  const variation=impact ? .96+Math.random()*.08:1
  const pitch=hit.params.pitch*variation
  const tone=timbres[hit.material]
  function envelope(source:AudioScheduledSourceNode,output:AudioNode,volume:number,peak:number,end:number){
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
  envelope(air,air.connect(band),impact ? .33:.12,impact ? .002:length*.62,length)
  if(!impact)return
  const energy=hit.material==='shield'
  tone.partials.forEach((hz,i)=>{
    const ring=ctx.createOscillator()
    const duration=(energy ? .34:.17)+decay*.55
    const frequency=hz*variation
    ring.frequency.setValueAtTime(frequency,t)
    if(energy){
      ring.frequency.exponentialRampToValueAtTime(frequency*1.65,t+.045)
      ring.frequency.exponentialRampToValueAtTime(frequency*.55,t+duration)
    }
    envelope(ring,ring,.135/(1+i*.65),.002,duration)
  })
  if(hit.material==='stone'){
    const grit=ctx.createBufferSource()
    grit.buffer=noise
    grit.playbackRate.value=.68*variation
    const filter=ctx.createBiquadFilter()
    filter.type='lowpass'
    filter.frequency.value=1700
    envelope(grit,grit.connect(filter),.48,.014,.19)
  }
  const base=pitch*tone.body
  const body=ctx.createOscillator()
  body.type='triangle'
  body.frequency.setValueAtTime(base*3,t)
  body.frequency.exponentialRampToValueAtTime(base,t+.022)
  body.frequency.exponentialRampToValueAtTime(base*.43,t+decay)
  envelope(body,body,.21+decay*.4,.003,decay)
}
