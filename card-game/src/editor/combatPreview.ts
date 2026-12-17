import type {Creature} from '../domain/cards.ts'
import {deathPlan} from '../animation/cardCombat.ts'
import {playDeath} from '../audio.ts'
import {demise} from '../scene/creature/death.ts'
import {layerCache} from '../scene/creature/cache.ts'
import type {CardArt} from '../workshop/cardArt.ts'
import {unitLayer} from './cropping.ts'

export function combatPreview(c:CanvasRenderingContext2D,art:CardArt,card:Creature){
  const layer=unitLayer(art,card,layerCache(),1)
  const {deathStyle,reactionPower}=art.style.unit
  const {visual,sound}=deathPlan(card.profile?.deathFx,deathStyle)
  const paint=visual==='off'?undefined:demise(layer,visual,reactionPower)
  return (before:number,now:number)=>{
    c.save();c.translate(320,240);c.scale(.79,.79)
    if(now<240)layer(c,now/1000)
    else{
      if(before<240&&sound!=='off')playDeath(sound,false,500)
      paint?.(c,Math.min(1,(now-240)/500),now/1000,0)
    }
    c.restore()
    return now<740
  }
}
