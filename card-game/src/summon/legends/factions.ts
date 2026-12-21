import {type Brush,repeat,pair,shape,metal,halo,ring,noise,orb,tau} from './paint.ts'

export const standards:Brush=(c,s)=>pair(c,()=>{
  c.rotate(.29*s.open)
  c.translate(1,0)
  c.fillStyle='#facc82';c.fillRect(-.04,-2.1,.08,3.18)
  shape(c,'M0 -2.53 L.16 -2.1 L0 -1.89 L-.16 -2.1Z','#ffe79f')
  c.transform(1,.13*Math.sin(9*s.t),0,1,0,0)
  shape(c,'M0 -1.86 Q.55 -2 1.37 -1.43 L1.04 -.9 L1.36 -.26 Q.88 -.77 0 -.54Z',metal(c,'#d12b23','#691623'),'#ffc764')
  c.translate(.61,-1.24);ring(c,.23,'#ffcf54',.074);orb(c,.14,'#ffe693','#fa7214')
})

export const hive:Brush=(c,s)=>{
  c.rotate(s.t*.65)
  repeat(c,12,i=>{
    c.rotate(i*tau/12);c.translate(0,-1.74);c.rotate(-i*tau/12)
    shape(c,'M-.5 0 L-.25 -.433 L.25 -.433 L.5 0 L.25 .433 L-.25 .433Z','#173921','#ffe379')
    orb(c,.2+.12*Math.sin(9*s.t+i),'#ffff83','#809c13')
  })
}
export const spores:Brush=(c,s)=>{
  repeat(c,24,i=>{
    c.rotate(tau*noise(i+4))
    const d=1+noise(i)*1.9*s.open
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(.92,-1,0,-d)
    c.strokeStyle='#88d9a5';c.lineWidth=.03;c.stroke()
    c.translate(0,-d);c.rotate(i+s.t)
    const hue=i%2?'#80ffb7':'#ffad60'
    halo(c,0,0,.5,hue,.67);orb(c,.08+.16*noise(i+33),hue,'#263355')
  })
}
export const sand:Brush=(c,s)=>{
  repeat(c,7,i=>{
    c.translate(0,(i-3)*.39);c.scale(1,.23);c.rotate(i+s.t*7)
    c.beginPath();c.arc(0,0,1.52+.15*i,0,4.3)
    c.strokeStyle=i%2?'#ffdc95':'#dc8341';c.lineWidth=.14;c.stroke()
    halo(c,1.52+.15*i,0,.6,'#ffe489',1)
  })
}
export const mirrors:Brush=(c,s)=>{
  pair(c,()=>repeat(c,3,i=>{
    c.rotate((i-1)*.92*s.open);c.translate(1.86,0)
    c.scale(.24+.76*Math.abs(Math.cos(s.t*4+i)),1)
    shape(c,'M0 -.99 L.43 -.47 L.43 .47 L0 .99 L-.43 .47 L-.43 -.47Z',metal(c,'#38d5e2','#37185a'),'#ffe5a2')
    shape(c,'M-.39 .19 L.39 -.46 L.39 -.17 L-.39 .36Z','#ffffffaa')
  }))
}
export const claws:Brush=(c,s)=>pair(c,()=>repeat(c,3,i=>{
  c.translate(1.14+i*.38,.24*i);c.rotate(.31)
  c.scale(1,.74+.26*s.open)
  shape(c,'M-.12 1.24 Q-.72 -.75 .64 -2.01 Q-.31 -.63 .11 .93Z','#0d202a','#5defff')
  shape(c,'M-.12 1.24 Q-.56 -.75 .64 -2.01 Q-.43 -.66 -.12 1.24','#ffffff')
  halo(c,-.13,1.24,.48,'#72ffff',.94)
}))
export const hunt:Brush=(c,s)=>{
  c.rotate(s.t*.85)
  ring(c,1.44,'#4ad6ff',.04)
  repeat(c,4,i=>{
    c.rotate(i*tau/4);c.translate(0,-2.48+s.open*.96)
    shape(c,'M0 .44 L-.32 -.35 L0 -.19 L.32 -.35Z',metal(c,'#84eeff','#265ba3'),'#e6ffff')
    c.fillStyle='#74e6ff';c.fillRect(-.03,-1.37,.06,1.2)
  })
}
