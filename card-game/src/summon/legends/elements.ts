import {type Brush,repeat,pair,shape,metal,halo,ring,noise,tau} from './paint.ts'

export const cutlasses:Brush=(c,s)=>pair(c,()=>{
  c.rotate((1-s.open)*1.7-.09*s.flash)
  shape(c,'M-.96 1.25 Q.45 -.88 2.63 -1.87 Q1.67 -.65 -.74 1.46Z',metal(c,'#99d8ee','#193654'),'#fff3ce')
  shape(c,'M-.96 1.25 L-1.48 1.95 L-1.34 2 L-.76 1.38 M-1.45 1 Q-.46 1.08 -.55 1.92 Q-.92 1.41 -1.45 1',metal(c,'#f9a434','#702418'),'#ffdc74')
  halo(c,2.52,-1.8,.48,'#ffcc52',.97)
})

export const tusks:Brush=(c,s)=>pair(c,()=>{
  c.rotate(.44*(1-s.open)+.18*s.flash)
  shape(c,'M.4 .8 C2.4 2.2 3.1 -.7 2 -1.72 C2.52 -.33 1.6 .83 .48 .14Z',metal(c,'#ffd596','#8f5336'),'#ffedbd')
  shape(c,'M1.12 .3 L1.51 1.15 L1.92 .92 L1.45 .15Z',metal(c,'#cf7b3d','#52282a'),'#ffbd56')
  halo(c,1.53,.64,.35,'#f3761d',.8)
})

export const winter:Brush=(c,s)=>{
  c.rotate(.65*s.open+.32*s.t)
  ring(c,1.38,'#c6fbff',.028)
  repeat(c,6,i=>{
    c.rotate(i*tau/6)
    const ice=metal(c,'#81eaff','#1168bb')
    shape(c,'M0 -.86 L-.22 -1.68 L0 -2.62 L.22 -1.68Z',ice,'#deffff')
    shape(c,'M0 -.86 L0 -2.62 L.21 -1.68Z','#4ea9de')
    pair(c,()=>shape(c,'M0 -1.35 L.48 -1.9 L.35 -1.47 L0 -1.2Z',ice,'#b1ffff'))
    halo(c,0,-1.7,.43,'#d0ffff',.85)
  })
}

export const inferno:Brush=(c,s)=>{
  c.rotate(-s.t*2.9)
  repeat(c,16,i=>{
    c.rotate(i*tau/16)
    c.scale(1,.74+noise(i)*.31+.12*Math.sin(12*s.t+i))
    const fire=c.createLinearGradient(0,-.75,0,-2.74)
    fire.addColorStop(0,'#fffbd4');fire.addColorStop(.45,'#ff9220');fire.addColorStop(1,'#d4031400')
    shape(c,'M-.39 -.78 C-.75 -1.89 .79 -1.86 .63 -2.93 C1.09 -1.76 .19 -1.76 .26 -.81Z',fire)
    shape(c,'M-.3 -.9 Q-.5 -1.54 .34 -1.95 Q-.11 -1.44 .11 -.85Z','#fff09a')
  })
}
