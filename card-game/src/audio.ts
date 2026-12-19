import {FireAudio,type FireMix} from './fireAudio.ts'
import {StormMixer,type Mix} from './stormMixer.ts'
import type { DeathKind } from './animation/death'
import type { Hit } from './animation/arena'

declare const __FIRE_MIX__:FireMix
export const fireAudio=new FireAudio(__FIRE_MIX__)
export function prepareFire(){
  unlock()
  if(audio&&bus)return fireAudio.connect(audio,bus,import.meta.env.BASE_URL)
}
declare const __STORM_MIX__:Mix
export const mixer=new StormMixer(__STORM_MIX__)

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
  unlockImpact()
  if(audio&&bus)return mixer.connect(audio,bus,import.meta.env.BASE_URL)
}
export function unlockImpact(){
  if(!window.AudioContext)return
  audio??=new AudioContext()
  if(!bus){
    // Shared soft ceiling without look-ahead delay.
    bus=audio.createWaveShaper()
    bus.curve=Float32Array.from({length:2049},(_,i)=>.84*Math.tanh((i-1024)/900))
    bus.connect(audio.destination)
  }
  if(audio.state==='suspended')void audio.resume()
  return {ctx:audio,mix:bus}
}
export function pauseAudio(paused:boolean){
  if(!audio||audio.state==='closed')return
  if(paused)void audio.suspend()
  else void audio.resume()
}
export function silence(){
  fireAudio.stop()
  mixer.stop()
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

// The two rising pitches from the summon workshop, shared by a whole group.
export function tokenArrival(){
  if(!audio||!bus||audio.state!=='running'||document.hidden)return
  const t=audio.currentTime
  for(const [hz,volume] of [[196,.075],[294,.038]]){
    const tone=audio.createOscillator()
    tone.frequency.setValueAtTime(hz,t)
    tone.frequency.exponentialRampToValueAtTime(hz*4,t+.33)
    envelope(audio,bus,t,tone,tone,volume,.18,.42)
  }
}

function noiseBuffer(ctx:AudioContext){
  if(!noise){
    noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.4),ctx.sampleRate)
    const samples=noise.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  }
  return noise
}

// Web Audio shapes the short one-shot envelopes.
export function play(hit:Pick<Hit,'material'|'params'|'pulse'>,impact:boolean){
  if(!audio||!bus||audio.state!=='running')return
  const ctx=audio,t=ctx.currentTime
  if(hit.pulse?.kind==='fire')return
  if(hit.pulse?.storm){
    if(impact)mixer.contact(hit.pulse.storm.spell,hit.pulse.index)
    return
  }
  const kind=hit.pulse?.kind
  let mix:AudioNode=bus
  if(kind){
    const level=ctx.createGain()
    level.gain.value=kind==='wave' ? .21:kind==='blast' ? .46:.78
    level.connect(bus)
    mix=level
  }
  const {decay,dash}=hit.params
  const variation=impact ? .96+Math.random()*.08:1
  const pitch=hit.params.pitch*variation
  const tone=timbres[hit.material]
  const air=ctx.createBufferSource(), band=ctx.createBiquadFilter()
  air.buffer=noiseBuffer(ctx)
  band.type='bandpass'
  band.frequency.setValueAtTime(impact?tone.start*variation:pitch*4,t)
  const length=impact ? tone.length:dash/1000
  band.frequency.exponentialRampToValueAtTime(impact?tone.end*variation:pitch*17,t+length)
  const attack=hit.material==='shield' ? .16:.33
  envelope(ctx,mix,t,air,air.connect(band),impact ? attack:.12,impact ? .002:length*.62,length)
  if(!impact)return
  if(kind==='bolt'){
    const zap=ctx.createBufferSource(),high=ctx.createBiquadFilter()
    zap.buffer=noiseBuffer(ctx)
    high.type='bandpass'
    high.frequency.setValueAtTime(8500,t)
    high.frequency.exponentialRampToValueAtTime(1250,t+.09)
    envelope(ctx,mix,t,zap,zap.connect(high),.38,.002,.095)
  }else if(kind==='blast'){
    const boom=ctx.createOscillator()
    boom.frequency.setValueAtTime(154,t)
    boom.frequency.exponentialRampToValueAtTime(39,t+.21)
    envelope(ctx,mix,t,boom,boom,.28,.008,.25)
  }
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
    grit.buffer=noiseBuffer(ctx)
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
export function playDeath(kind:DeathKind,accent:boolean,duration:number){
  if(!audio||!bus||audio.state!=='running')return
  const ctx=audio,mix=bus,t=ctx.currentTime
  if(kind!=='break'&&kind!=='burn'&&kind!=='mist'){
    resonances(ctx,mix,noiseBuffer(ctx),kind,accent,duration)
    return
  }
  const sound=endings[kind]
  const air=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
  air.buffer=noiseBuffer(ctx)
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

// The second accent is fired by the visual timeline, including after slow motion.
function resonances(ctx:AudioContext,mix:AudioNode,buffer:AudioBuffer,
  kind:Exclude<DeathKind,keyof typeof endings>,accent:boolean,duration:number){
  const t=ctx.currentTime
  function tone(hz:number,endHz:number,volume:number,peak:number,end:number,pan=0){
    const osc=ctx.createOscillator()
    osc.frequency.setValueAtTime(hz,t)
    osc.frequency.exponentialRampToValueAtTime(endHz,t+end)
    const stereo=ctx.createStereoPanner()
    stereo.pan.setValueAtTime(pan,t)
    stereo.pan.linearRampToValueAtTime(0,t+end)
    envelope(ctx,mix,t,osc,osc.connect(stereo),volume,peak,end)
  }
  function air(hz:number,endHz:number,volume:number,peak:number,end:number){
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
    source.buffer=buffer
    source.loop=true
    filter.type='bandpass'
    filter.frequency.setValueAtTime(hz,t)
    filter.frequency.exponentialRampToValueAtTime(endHz,t+end)
    envelope(ctx,mix,t,source,source.connect(filter),volume,peak,end)
  }
  if(kind==='ice'){
    if(accent){
      air(5900,1100,.32,.002,.115)
      for(const hz of [1730,2670,3980])tone(hz,hz*.99,.044,.003,.31-hz*.00003)
    }else{
      const end=duration*.39
      air(1350,6900,.14,end*.62,end)
      tone(1220,1820,.023,end*.48,end,-.34)
    }
  }else if(kind==='blood'){
    if(accent){
      air(1050,195,.41,.012,.23)
      tone(176,63,.068,.01,.15)
    }else tone(104,42,.17,.012,.21)
  }else if(kind==='storm'){
    if(accent){
      air(8800,730,.31,.002,.105)
      tone(1040,92,.094,.002,.083)
    }else{
      // Two closely spaced noise peaks form a short crackle.
      air(2900,7200,.16,.002,.053)
      air(7300,3200,.14,.039,.095)
      tone(395,885,.025,duration*.43,duration*.56)
    }
  }else if(kind==='shadow'){
    if(accent){
      tone(79,31,.19,.009,.26)
      air(470,120,.36,.01,.19)
    }else air(680,220,.31,duration*.41,duration*.68)
  }else if(kind==='void'){
    if(accent){
      tone(138,34,.22,.004,.17)
      air(840,100,.24,.003,.115)
    }else{
      const time=.78*duration
      for(const side of [-1,1])tone(62+side*2,163+side*3,.085,time*.86,time+.06,side*.8)
      air(260,3100,.18,time*.88,time+.04)
    }
  }else if(kind==='rise'){
    if(!accent)air(1700,5600,.08,.085,.43)
    const chord=accent?[1318,1976,2643]:[659,988,1318]
    chord.forEach((hz,i)=>tone(hz,hz,.054/(1+i*.55),.014+i*.033,.62-i*.085,(i-1)*.45))
  }else if(accent){
    air(7600,1200,.25,.003,.22)
    for(const hz of [1780,2950,4820])tone(hz,hz*.95,.048,.002,.12+hz/40000)
  }else air(800,6800,.26,.021,Math.min(.14,duration*.32))
}

export function playAbsorb(volume:number){
  if(!audio||!bus||audio.state!=='running'||!volume)return
  const ctx=audio,mix=bus,now=ctx.currentTime
  const scale=volume/100
  function note(delay:number,hz:number,endHz:number,gain:number,length:number){
    const source=ctx.createOscillator(),t=now+delay
    source.frequency.setValueAtTime(hz,t)
    source.frequency.exponentialRampToValueAtTime(endHz,t+Math.min(.055,length*.65))
    envelope(ctx,mix,t,source,source,gain*scale,.003,length)
  }
  function crunch(delay:number,hz:number,gain:number,length:number){
    const source=ctx.createBufferSource(),band=ctx.createBiquadFilter()
    source.buffer=noiseBuffer(ctx)
    band.type='bandpass'
    band.frequency.value=hz
    band.Q.value=.8
    envelope(ctx,mix,now+delay,source,source.connect(band),gain*scale,.002,length)
  }
  crunch(0,790,.32,.08)
  note(0,290,105,.26,.14)
  note(0,782,745,.12,.095)
  note(.008,1280,1230,.055,.065)
}

// Short wooden contact with a brighter rim transient, routed through the shared mix.
export function chipKnock(){
  if(!audio||!bus||audio.state!=='running'||document.hidden)return
  const now=audio.currentTime
  for(const [hz,volume,length] of [[192,.24,.13],[510,.075,.07],[1380,.045,.024]]){
    const tone=audio.createOscillator()
    tone.frequency.setValueAtTime(hz,now)
    tone.frequency.exponentialRampToValueAtTime(hz*.53,now+length)
    envelope(audio,bus,now,tone,tone,volume,.002,length)
  }
}

export function abilityTone(sound:import('./domain/actionFx.ts').ActionFx['sound']){
  if(sound==='off'||!audio||!bus)return
  const ctx=audio
  const notes={fire:[165,88,311],ice:[1320,2093,3136],heal:[523,659,784],
    lightning:[1760,371,90],buff:[392,494,587,784],debuff:[392,311,233,147],
    shield:[587,1174,1760],destroy:[130,65,49],rattle:[220,233,110]}[sound]
  const chord=sound==='heal'||sound==='buff'||sound==='debuff'||sound==='rattle'
  notes.forEach((hz,i)=>{
    const t=ctx.currentTime+i*(chord?.083:.012)
    const osc=ctx.createOscillator()
    osc.type=sound==='fire'||sound==='lightning'||sound==='destroy'?'triangle':'sine'
    osc.frequency.setValueAtTime(hz,t)
    osc.frequency.exponentialRampToValueAtTime(hz*(sound==='fire'||sound==='destroy'?.18:sound==='lightning'?.08:sound==='ice'?.96:1.02),t+.22)
    envelope(ctx,bus!,t,osc,osc,(sound==='fire'?.21:.084)/(i+1),.008,chord?.48:.29)
  })
}
