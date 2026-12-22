import {type Brush,halo,noise,repeat,shape,tau} from './paint.ts'

// Small silhouettes move out of a portal behind the descending portrait.
export const procession:Brush=(c,s)=>{
  c.beginPath();c.arc(0,0,2.18,0,tau);c.fillStyle='#100930';c.fill()
  repeat(c,3,i=>{
    c.rotate(s.t*(i%2?-2:2)+i)
    c.lineWidth=.05+i*.015
    c.strokeStyle=['#e9dbff','#7c58ff','#ffd583'][i]
    c.setLineDash([.22+i*.11,.055]);c.beginPath();c.arc(0,0,2.1+i*.13,0,tau);c.stroke()
  })
  repeat(c,42,i=>{
    c.rotate(noise(i+9)*tau)
    halo(c,1+noise(i)*1.07,0,.06+noise(i+14)*.07,'#bddcff',.9)
  })
  repeat(c,11,i=>{
    const p=Math.min(1,Math.max(0,(s.t-.09-noise(i+3)*.2)*2.5))
    const angle=tau*i/11+s.t*.34,r=.65+p*1.94
    const k=p*(.67+.4*noise(i+10))
    c.translate(Math.cos(angle)*r,Math.sin(angle)*r-.19*Math.abs(Math.sin(11*s.t+i)))
    c.scale(k,k)
    halo(c,0,0,.48,'#ac8dff',.94)
    shape(c,'M-.19 -.29 L-.07 -.19 Q0 -.23 .08 -.19 L.2 -.29 L.16 -.08 Q.27 .17 .11 .2 L.11 .28 H.02 V.21 H-.03 V.28 H-.12 V.19 Q-.27 .12 -.16 -.08 Z','#19112f','#c7abff')
    c.fillStyle='#ffe9a7'
    for(const x of [-.09,.04])c.fillRect(x,-.09,.05,.07)
  })
}
