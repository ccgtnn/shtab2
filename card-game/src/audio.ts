import {spells,type Cast} from './animation/magic.ts'
import {introMs} from './animation/thunder.ts'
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
// Follow game time even when speed changes mid-charge.
let hum:{osc:OscillatorNode,level:GainNode}|undefined
export function chargeSound(charge?:{elapsed:number,power:number},cast?:Cast){
  const low=cast&&(cast.kind==='tempest'||cast.kind==='judgment')
  if(cast){
    const duration=spells[cast.kind].charge
    charge={elapsed:introMs*(1-cast.wait/duration),power:cast.power}
  }
  if(!charge?.power||!audio||!bus||audio.state!=='running'||document.hidden){
    if(hum){
      hum.osc.stop()
      hum.osc.disconnect()
      hum.level.disconnect()
      hum=undefined
    }
    return
  }
  if(!hum){
    const osc=audio.createOscillator(),level=audio.createGain()
    osc.type='triangle'
    level.gain.value=0
    osc.connect(level).connect(bus)
    osc.start()
    hum={osc,level}
  }
  const u=charge.elapsed/introMs
  hum.osc.frequency.setTargetAtTime(low?48+93*u*u:190+880*u*u,audio.currentTime,.009)
  hum.level.gain.setTargetAtTime((low ? .185:.095)*charge.power*u,audio.currentTime,.006)
}
export function silence(){
  chargeSound()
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

function noiseBuffer(ctx:AudioContext){
  if(!noise){
    noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.4),ctx.sampleRate)
    const samples=noise.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  }
  return noise
}

// Only the arena triggers sounds. Web Audio shapes the short one-shot envelopes.
export function play(hit:Hit,impact:boolean){
  if(!audio||!bus||audio.state!=='running')return
  const ctx=audio,t=ctx.currentTime
  const spell=hit.pulse?.storm?.spell
  if(spell){
    // One bus accent per cast, including a full row. Secondary strikes are silent.
    if(!impact||hit.pulse!.index!==0)return
    const heavy=spell==='judgment',area=spell==='tempest',weak=spell==='spark'
    const crack=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
    crack.buffer=noiseBuffer(ctx)
    filter.type='bandpass'
    filter.frequency.setValueAtTime(weak?6100:8400,t)
    filter.frequency.exponentialRampToValueAtTime(weak?2600:670,t+(weak ? .042:.13))
    envelope(ctx,bus,t,crack,crack.connect(filter),weak ? .36:.67,.001,weak ? .055:.17)
    if(weak)return
    const bass=ctx.createOscillator(),length=heavy ? .78:area ? .62:.28
    bass.type='triangle'
    bass.frequency.setValueAtTime(heavy?91:area?124:182,t)
    bass.frequency.exponentialRampToValueAtTime(heavy?31:43,t+length)
    envelope(ctx,bus,t,bass,bass,heavy||area ? .52:.29,.009,length)
    if(area||heavy){
      const rumble=ctx.createBufferSource(),low=ctx.createBiquadFilter()
      rumble.buffer=noiseBuffer(ctx)
      rumble.playbackRate.value=.49
      low.type='lowpass'
      low.frequency.setValueAtTime(760,t)
      low.frequency.exponentialRampToValueAtTime(110,t+length)
      envelope(ctx,bus,t,rumble,rumble.connect(low),.84,.044,length)
    }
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
    const pulse=hit.pulse!
    if(pulse.storm){
      const click=ctx.createOscillator(),hz=1370*1.105**pulse.index
      click.frequency.setValueAtTime(hz,t)
      click.frequency.exponentialRampToValueAtTime(hz*.72,t+.046)
      envelope(ctx,mix,t,click,click,.14,.001,.065)
      if(pulse.index===4){
        const bass=ctx.createOscillator()
        bass.frequency.setValueAtTime(118,t)
        bass.frequency.exponentialRampToValueAtTime(37,t+.34)
        envelope(ctx,mix,t,bass,bass,.36,.009,.45)
      }
    }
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
