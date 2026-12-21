import type {Healing} from './lifesteal.ts'
import type {Arena,Hit} from '../animation/arena.ts'
import {materialFor} from '../animation/material.ts'
import {presets} from '../animation/presets.ts'
import {prepare,type Snapshot,type RouteOptions} from '../animation/route.ts'
import {motion} from '../animation/motion.ts'
import {palettes} from '../animation/energy.ts'
import type {Circle,Point} from '../scene/aim.ts'
import type {Board,Options} from './layout.ts'

export const lineup=['06','12','02','13','01','08','17'] as const
export function unitArt(arena:Arena,id:number){
  const index=arena.friendly(id)?id:id-arena.count+4
  return arena.card(id)?.art??lineup[index%lineup.length]
}

// Capture effective attack once. Buffs above seven never amplify camera shake.
const force=(power:number)=>Math.max(-1,Math.min(1,(power-4)/3))
const modes=['straight','arc','guide'] as const
export type Strike={power:number,healing?:Healing[],hit:Hit,rows:number[][],route:RouteOptions,snapshot?:Snapshot,chord:Point}

export function startStrike(arena:Arena,points:Circle[],from:number,to:number,o:Options,snapshot?:Snapshot,redirect=false):Strike|undefined{
  const weight=[presets.light,presets.medium,presets.heavy][o.strikeWeight]
  const power=arena.power(from),bias=force(power)
  const params={...weight,
    pull:weight.pull*(1+.42*bias),lift:weight.lift*(1+.32*bias),
    recoil:weight.recoil*(1+.29*bias),tilt:weight.tilt*(1+.22*bias),
    pitch:weight.pitch*(1-.21*bias),decay:weight.decay*(1+.19*bias),
    shake:weight.shake*o.strikeShake/100*(1+Math.min(0,bias)*.55),
    sparks:Math.round(weight.sparks*o.strikeSparks/100*(1+.28*bias))}
  const art=arena.hero(to)?undefined:unitArt(arena,to)
  const material=art?materialFor(art,arena.card(to)?.material):'flesh'
  if(!arena.attack(from,to,params,material,redirect))return
  const route={mode:modes[o.strikeMode],bend:o.strikeBend,lean:o.strikeLean,trail:o.strikeTrail,color:palettes.scarlet.inner}
  const chord=delta(points[from],points[to])
  return {power,hit:arena.tracks[0],rows:[arena.row(0),arena.row(1)],route,snapshot,chord}
}

export function combatRim(p:Circle,hero:boolean){
  return {...p,r:p.r*(hero?1:.83)}
}

const delta=(a:Point,b:Point)=>({x:b.x-a.x,y:b.y-a.y})

// Guide controls are offsets in launch pixels. Rotate and scale them into
// the new chord before the lab's field limits are applied after a resize.
function remap(snapshot:Snapshot|undefined,old:Point,next:Point):Snapshot|undefined{
  if(!snapshot||snapshot==='straight'||(old.x===next.x&&old.y===next.y))return snapshot
  const d=old.x**2+old.y**2
  if(!d)return 'straight'
  const cos=(old.x*next.x+old.y*next.y)/d
  const sin=(old.x*next.y-old.y*next.x)/d
  const move=({x,y}:Point)=>({x:x*cos-y*sin,y:x*sin+y*cos})
  return [move(snapshot[0]),move(snapshot[1]),move(snapshot[2])]
}

// Rebuild the length table only when the strike or viewport changes.
export function trajectory(strike:Strike,points:Circle[],arena:Arena,b:Board){
  const {hit,route,snapshot}=strike
  const a=combatRim(points[hit.from],arena.hero(hit.from)),target=combatRim(points[hit.to],arena.hero(hit.to))
  const guide=remap(snapshot,strike.chord,delta(a,target))
  const path=prepare(a,target,route,guide,{width:b.w,height:b.hand.field},hit.params.lift)
  function sample(){
    const m=motion(a,target,hit,path,force(strike.power))
    // Bound recoil on edge slots without moving the resting centre.
    const pad=Math.min(target.r+Math.abs(m.shake),target.x,b.w-target.x)
    m.target.x=Math.max(pad,Math.min(b.w-pad,m.target.x))
    return m
  }
  return {hit,a,b:target,sample}
}
