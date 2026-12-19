import shard from './shard.mp3?inline'
import chip from './chip.mp3?inline'
import stream from './stream.mp3?inline'
import rime from './rime.mp3?inline'
import snow from './snow.mp3?inline'
import drift from './drift.mp3?inline'
import {gather,type Ice} from '../animation/ice.ts'
import wave from './wave.mp3?inline'
import blizzard from './blizzard.mp3?inline'
import volley from './volley.mp3?inline'
import fracture from './fracture.mp3?inline'
import chime from './chime.mp3?inline'
import splinter from './splinter.mp3?inline'
import {defaults,type Frost} from '../animation/frost.ts'
import {unlockImpact} from '../audio.ts'

const clips={
  shard:{cast:shard,hit:chip},stream:{cast:stream,hit:rime},snow:{cast:snow,hit:drift},
  wave:{cast:wave,hit:fracture},blizzard:{cast:blizzard,hit:chime},volley:{cast:volley,hit:splinter}}
function voice(enabled:()=>boolean,speed:()=>number){
  const buffers=new Map<string,Promise<AudioBuffer>>()
  const active=new Set<AudioBufferSourceNode>()
  let session=0
  function stop(){
    session++
    for(const node of active)node.stop()
    active.clear()
  }
  function play(pair:{cast:string,hit:string},key:'cast'|'hit',volume:number,rate:number,hitGain:number,current:()=>boolean){
    if(key==='cast')stop()
    if(!enabled()||!volume||document.hidden)return
    const audio=unlockImpact()
    if(!audio)return
    const {ctx,mix}=audio,stamp=session
    function load(url:string){
      if(!buffers.has(url))buffers.set(url,fetch(url).then(r=>r.arrayBuffer()).then(data=>ctx.decodeAudioData(data)))
      return buffers.get(url)!
    }
    if(key==='cast')void load(pair.hit).catch(()=>buffers.delete(pair.hit))
    load(pair[key]).then(buffer=>{
      if(session!==stamp||document.hidden||!enabled()||!current()||ctx.state!=='running')return
      const node=ctx.createBufferSource(),gain=ctx.createGain()
      node.buffer=buffer
      const stretch=key==='cast'?rate:1
      node.playbackRate.value=Math.max(.4,Math.min(2.2,stretch*speed()))
      gain.gain.value=volume/100*(key==='cast'?.51:hitGain)
      node.connect(gain).connect(mix)
      active.add(node)
      node.onended=()=>{active.delete(node);node.disconnect();gain.disconnect()}
      node.start()
    }).catch(()=>buffers.delete(pair[key]))
  }
  return {play,stop}
}
const action=voice(()=>true,()=>1)
export function iceCue(variant:import('../animation/ice.ts').IceKind,key:'cast'|'hit',ms:number){
  action.play(clips[variant],key,72,{shard:440,stream:580,snow:800}[variant]/ms,variant==='snow'?.36:.95,()=>true)
}
export function frostAudio(frost:Frost,ice:Ice,enabled:()=>boolean,speed:()=>number){
  const {play,stop}=voice(enabled,speed)
  frost.cue=(s,key)=>play(clips[s.variant],key,s.volume,defaults(s.variant).flightMs/s.flightMs,
    s.variant==='wave'?.59:.93,()=>frost.cast===s)
  const timing={shard:440,stream:580,snow:800}
  function single(key:'cast'|'hit'){
    const s=ice.shot
    if(s?.fx)return
    if(s)play(clips[s.variant],key,72,timing[s.variant]/(gather+s.flight),
      s.variant==='snow'?.36:.95,()=>ice.shot===s)
  }
  ice.onLaunch=()=>single('cast')
  ice.onContact=()=>single('hit')
  return stop
}
