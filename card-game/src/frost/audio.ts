import {audioBuffer} from '../audioBuffer.ts'
import shard from './shard.mp3'
import chip from './chip.mp3'
import stream from './stream.mp3'
import rime from './rime.mp3'
import snow from './snow.mp3'
import drift from './drift.mp3'
import {gather,type Ice} from '../animation/ice.ts'
import wave from './wave.mp3'
import blizzard from './blizzard.mp3'
import volley from './volley.mp3'
import fracture from './fracture.mp3'
import chime from './chime.mp3'
import splinter from './splinter.mp3'
import {defaults,isFrost,type School,type Frost} from '../animation/frost.ts'
import {unlockImpact} from '../audio.ts'

const clips={
  shard:{cast:shard,hit:chip},stream:{cast:stream,hit:rime},snow:{cast:snow,hit:drift},
  wave:{cast:wave,hit:fracture},blizzard:{cast:blizzard,hit:chime},volley:{cast:volley,hit:splinter}}
function voice(enabled:()=>boolean,speed:()=>number){
  const active=new Set<AudioBufferSourceNode>()
  let session=0,contacts=0
  function stop(){
    session++
    for(const node of active)node.stop()
    active.clear()
  }
  function play(pair:{cast:string,hit:string},key:'cast'|'hit',volume:number,rate:number,hitGain:number,current:()=>boolean){
    if(key==='cast')stop()
    else contacts++
    if(!enabled()||!volume||document.hidden)return
    const audio=unlockImpact()
    if(!audio)return
    const {ctx,mix}=audio,stamp=session,atLaunch=contacts
    const clip=audioBuffer(ctx,pair[key])
    if(key==='cast')void audioBuffer(ctx,pair.hit).catch(()=>{})
    clip.then(buffer=>{
      // A slow cast must never start after its impact.
      if(key==='cast'&&contacts!==atLaunch)return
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
    }).catch(()=>{})
  }
  return {play,stop}
}
function groupCue(play:ReturnType<typeof voice>['play'],variant:School,key:'cast'|'hit',volume:number,ms:number,current:()=>boolean){
  play(clips[variant],key,volume,defaults(variant).flightMs/ms,variant==='wave'?.59:.93,current)
}
const primary=voice(()=>true,()=>1),secondary=voice(()=>true,()=>1)
export function stopIceCue(){primary.stop();secondary.stop()}
export function iceCue(variant:import('../animation/ice.ts').IceKind|School,key:'cast'|'hit',ms:number,volume=72,second=false){
  const action=second?secondary:primary
  if(isFrost(variant))return groupCue(action.play,variant,key,volume,ms,()=>true)
  action.play(clips[variant],key,volume,{shard:440,stream:580,snow:800}[variant]/ms,variant==='snow'?.36:.95,()=>true)
}
export function frostAudio(frost:Frost,ice:Ice,enabled:()=>boolean,speed:()=>number){
  const {play,stop}=voice(enabled,speed)
  frost.cue=(s,key)=>groupCue(play,s.variant,key,s.volume,s.flightMs,()=>frost.cast===s)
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
