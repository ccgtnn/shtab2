import type { Hit } from './animation/arena'

let audio:AudioContext|undefined
let noise:AudioBuffer|undefined
const active=new Set<AudioScheduledSourceNode>()
export function unlock(){
  if(!window.AudioContext)return
  audio??=new AudioContext()
  if(audio.state==='suspended')void audio.resume()
}
export function silence(){
  for(const source of active)source.stop()
  active.clear()
}

// Only the arena triggers sounds. Web Audio shapes the short one-shot envelopes.
export function play(hit:Hit,impact:boolean){
  if(!audio||audio.state!=='running')return
  const ctx=audio, t=ctx.currentTime
  const {pitch,decay,dash}=hit.params
  function envelope(source:AudioScheduledSourceNode,output:AudioNode,volume:number,peak:number,end:number){
    const gain=ctx.createGain()
    gain.gain.setValueAtTime(0,t)
    gain.gain.linearRampToValueAtTime(volume,t+peak)
    gain.gain.exponentialRampToValueAtTime(.0001,t+end)
    output.connect(gain).connect(ctx.destination)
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
  band.frequency.setValueAtTime(pitch*(impact?23:4),t)
  const length=impact ? .058:dash/1000
  band.frequency.exponentialRampToValueAtTime(pitch*(impact?5:17),t+length)
  envelope(air,air.connect(band),impact ? .33:.12,impact ? .002:length*.62,length)
  if(!impact)return
  const body=ctx.createOscillator()
  body.type='triangle'
  body.frequency.setValueAtTime(pitch*3,t)
  body.frequency.exponentialRampToValueAtTime(pitch,t+.022)
  body.frequency.exponentialRampToValueAtTime(pitch*.43,t+decay)
  envelope(body,body,.21+decay*.4,.003,decay)
}
