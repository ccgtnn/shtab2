import {type Brush,repeat,pair,shape,metal,halo,ring,orb,noise,tau} from './paint.ts'

export const genesis:Brush=(c,s)=>{
  repeat(c,30,i=>{
    const a=i*.24+s.t*4
    c.translate(Math.sin(a)*1.64,(i%15-7)*.27)
    const r=.075+.058*Math.cos(a)
    halo(c,0,0,r*3,'#8bffc3',.78)
    orb(c,r,i<15?'#8fffc8':'#dfa8ff','#333889')
  })
}
export const memory:Brush=(c,s)=>{
  repeat(c,9,i=>{
    c.rotate((i-4)*.49*s.open)
    c.translate(0,-1.66-.15*Math.sin(s.t*9+i))
    c.beginPath();c.roundRect(-.32,-.53,.64,1.06,.06)
    c.fillStyle='#42205e';c.fill();c.strokeStyle='#edc485';c.lineWidth=.046;c.stroke()
    shape(c,'M0 -.4 L.24 0 L0 .4 L-.24 0Z',metal(c,'#be80ff','#51098b'))
    orb(c,.115,'#ffe8a9','#854786')
  })
}
export const worlds:Brush=(c,s)=>{
  repeat(c,3,i=>{
    c.rotate(i*1.05+s.t*.6);c.scale(1,.43)
    ring(c,2.47,'#8ddaff',.038)
    const a=i*2+s.t*3
    c.translate(Math.cos(a)*2.47,Math.sin(a)*2.47);c.scale(1,1/.43)
    const hue=['#55caff','#ff903e','#87ffda'][i]
    halo(c,0,0,.85,hue,.8);orb(c,.34,hue,'#161749')
  })
}
export const beacon:Brush=(c,s)=>{
  c.save();c.scale(1,.34)
  repeat(c,4,i=>{
    c.translate(0,2.8-((s.t*6+i*1.6)%6.4))
    ring(c,1.76,'#8affec',.055)
  })
  c.restore()
  pair(c,()=>{
    c.translate(1.62,0)
    c.scale(.48,1)
    halo(c,0,0,2.45,'#47ffda',.85)
    shape(c,'M0 -2.55 L.23 0 L0 2 L-.23 0Z','#beffed')
  })
}
export const souls:Brush=(c,s)=>{
  repeat(c,5,i=>{
    c.rotate(i*tau/5-s.t*1.84)
    c.translate(0,-1.85+Math.sin(s.t*6+i)*.25)
    halo(c,0,0,.88,'#56ffba',.66)
    shape(c,'M-.31 0 C-.4 -.62 .33 -.47 .36 -.06 Q.38 .19 1.53 .66 Q.47 .5 .05 .36 Q-.32 .27 -.31 0','#adffdc')
    pair(c,()=>shape(c,'M.03 -.09 Q.32 -.29 .21 -.05 Q.08 .08 .03 -.09','#0b1830'))
  })
}
export const fracture:Brush=(c,s)=>{
  c.rotate(.42)
  repeat(c,18,i=>{
    c.rotate(i*tau/18)
    c.translate(0,-1.12-noise(i)*.8*(1-s.flash))
    c.rotate(s.t*3+noise(i))
    shape(c,'M-.22 .32 L0 -1.06 L.28 -.16Z',metal(c,'#77aeff','#1a1343'),'#dedaff')
    shape(c,'M-.22 .32 L0 -1.06 L0 0Z','#7248ca')
  })
}
