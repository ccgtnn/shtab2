import {bindings,strip} from '../scene/creature/silence.ts'
import type {Settings} from '../creatures/settings.ts'

// The card bears the same seal and chain links as the workshop effect.
export function silenceArt(look:Settings,orb:HTMLImageElement,ring:HTMLImageElement){
  const plate=document.createElement('canvas')
  plate.width=plate.height=512
  const c=plate.getContext('2d')!
  c.fillStyle='#100925'
  c.fillRect(0,0,512,512)
  c.globalCompositeOperation='lighter'
  c.drawImage(orb,46,-42,420,420)
  c.drawImage(ring,52,-36,408,408)
  c.globalCompositeOperation='source-over'
  c.translate(256,182)
  c.scale(1.65,1.65)
  bindings({...look,shape:'circle',silence:'B',chainY:-54,chainSize:125},strip(2))(c,0,0)
  return plate
}
