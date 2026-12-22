import {procession} from './procession.ts'
import type {Entrance} from '../../animation/legendEntrance.ts'
import type {Pen} from '../stage.ts'
import {type Brush,halo,noise,tau,repeat} from './paint.ts'
import {cutlasses,tusks,winter,inferno} from './elements.ts'
import {genesis,memory,worlds,beacon,souls,fracture} from './arcana.ts'
import {standards,hive,spores,sand,mirrors,claws,hunt} from './factions.ts'

const themes:Record<Entrance['effect'],[Brush,string]>={
  procession:[procession,'#9664ff'],
  cutlasses:[cutlasses,'#ffab33'],tusks:[tusks,'#cf6932'],winter:[winter,'#50caff'],
  inferno:[inferno,'#ff4914'],genesis:[genesis,'#51f9be'],memory:[memory,'#aa5bff'],
  worlds:[worlds,'#4783fe'],beacon:[beacon,'#53ffdb'],souls:[souls,'#34b583'],
  fracture:[fracture,'#8356ff'],standards:[standards,'#ff9f2e'],hive:[hive,'#bed235'],
  spores:[spores,'#46dc79'],sand:[sand,'#ffb246'],mirrors:[mirrors,'#5fe6f4'],
  claws:[claws,'#26c6ff'],hunt:[hunt,'#4f96fb']
}

export function entrance(c:Pen,s:Entrance,r:number){
  const [paint,hue]=themes[s.effect]
  c.save()
  c.scale(r,r);c.translate(0,-s.lift)
  c.globalAlpha*=s.alpha
  halo(c,0,0,3.65,'#070416',.87)
  halo(c,0,0,2.95+s.flash,hue,.88)
  c.save();c.scale(s.span,s.span);paint(c,s);c.restore()
  c.globalCompositeOperation='lighter'
  repeat(c,26,i=>{
    c.rotate(tau*noise(i))
    const d=(1+noise(i+31)*2.35)*s.open
    c.fillStyle=i%4?hue:'#fffced'
    c.fillRect(d,0,.038+noise(i+1)*.14,.034)
  })
  halo(c,0,0,1.63,hue,.7+s.flash*.3)
  c.restore()
}
