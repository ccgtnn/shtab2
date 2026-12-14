import { test } from 'node:test'
import assert from 'node:assert/strict'
import { approach, arrow, attachment, Bend, defaults, rim, sweepAngle } from '../src/scene/aim.ts'
import { Guide } from '../src/scene/guide.ts'

const source={x:160,y:410,r:35}, target={x:160,y:130,r:35}
const normal=a=>({x:Math.sin(a),y:Math.cos(a)})
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function route(from,to,n,w=320,h=540,settings=defaults){
  return approach(from,to,n,sweepAngle(from,to,n,undefined,w,h),settings,w,h,new Bend())
}
function checkPath(path,to,n,w,h){
  assert.ok(path.total>0 && Number.isFinite(path.total))
  assert.ok(distance(path.tip,attachment(to,n))<1e-6)
  assert.ok(Math.hypot(path.axis.dx+n.x,path.axis.dy+n.y)<1e-6)
  const before=path.at(path.total-.001)
  assert.ok(-before.dx*n.x-before.dy*n.y>.999)
  const samples=Array.from({length:101},(_,i)=>path.at(path.total*i/100))
  for(const p of samples){
    assert.ok(Object.values(p).every(Number.isFinite))
    assert.ok(p.x>=0 && p.x<=w && p.y>=0 && p.y<=h)
    assert.ok(distance(p,to)>=to.r-1e-6)
    assert.ok(Math.abs(Math.hypot(p.dx,p.dy)-1)<1e-6)
  }
  const cross=(a,b,p)=>(b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x)
  for(let i=1;i<samples.length;i++){
    const a=samples[i-1],b=samples[i]
    assert.ok(distance(a,b)>0)
    for(let j=1;j<i-1;j++){
      const c=samples[j-1],d=samples[j]
      if(cross(a,b,c)*cross(a,b,d)<0)assert.ok(cross(c,d,a)*cross(c,d,b)>=0,'loop')
    }
  }
}

test('radial approach stays outside the disk without loops at diagonals, edges and short ranges',()=>{
  for(const [from,to,w,h] of [
    [source,target,320,540],
    [source,target,320,Infinity],
    [{x:270,y:380,r:30},{x:26,y:60,r:25},320,420],
    [{x:80,y:400,r:26},{x:290,y:32,r:28},320,480],
    [{x:160,y:205,r:35},target,320,540],
  ]){
    for(let i=0;i<16;i++){
      const n=normal(i*Math.PI/8)
      checkPath(route(from,to,n,w,h),to,n,w,h)
    }
  }
})

test('crossing the antipode preserves the flank and continuous shaft motion',()=>{
  let sweep,prev
  const bend=new Bend()
  for(let i=0;i<=210;i++){
    const n=normal(i*Math.PI/180)
    sweep=sweepAngle(source,target,n,sweep,320,540)
    const p=approach(source,target,n,sweep,defaults,320,540,bend)
    if(prev){
      for(const t of [.25,.5,.75,1])assert.ok(distance(p.at(p.total*t),prev.at(prev.total*t))<5)
    }
    if(i>=170)assert.ok(sweep<0)
    prev=p
    bend.advance(16,80)
  }
})

test('wrap strength changes clearance and preserves distance spacing',()=>{
  const n=normal(Math.PI)
  const tight=route(source,target,n,320,540,{...defaults,clearance:0})
  const wide=route(source,target,n,320,540,{...defaults,clearance:1})
  assert.ok(wide.total>tight.total)
  const step=wide.shaft/wide.count
  for(let i=0;i<wide.count;i++){
    let d=0,prev=wide.at(step*i)
    for(let k=1;k<=12;k++){
      const point=wide.at(step*(i+k/12))
      d+=distance(point,prev)
      prev=point
    }
    assert.ok(Math.abs(d-step)<step*.02)
  }
})

test('classic and disabled wrap preserve the original path, free aim is unchanged',()=>{
  const direction=normal(2.8)
  const cursor=attachment(rim(target),direction)
  for(const style of ['classic','arc','energy','segments'])for(const wrap of [false,true]){
    const settings={...defaults,style,wrap}
    for(const locked of [true,false]){
      const g=new Guide()
      g.draw([source,target],0,{cursor,id:1,direction},()=>locked,settings,320,540)
      if(locked && wrap && style!=='classic'){
        checkPath(g.shape,rim(target),direction,320,540)
      }else{
        const old=arrow(rim(source),cursor,settings,320,540)
        for(const t of [0,.25,.5,1])assert.deepEqual(g.shape.at(t*g.shape.total),old.at(t*old.total))
      }
    }
  }
})

test('full rotation changes flanks once, keeps the tip live and reuses a settled path',()=>{
  const guide=new Guide()
  const settings={...defaults,elasticity:0}
  const draw=direction=>guide.draw([source,target],0,{id:1,direction,cursor:target},()=>true,settings,320,540)
  let transitions=0, direction
  for(let i=0;i<=360;i++){
    const n=normal(i*Math.PI/180)
    direction=n
    guide.advance(16,settings)
    draw(direction)
    if(guide.blend===0)transitions++
    nearTip(guide.shape,direction)
  }
  assert.equal(transitions,1)
  const settled=guide.shape
  guide.advance(120,settings)
  draw(direction)
  assert.equal(guide.shape,settled)
  function nearTip(p,n){
    assert.ok(distance(p.tip,attachment(rim(target),n))<1e-6)
    assert.ok(Math.abs(p.axis.dx+n.x)+Math.abs(p.axis.dy+n.y)<1e-6)
  }
})
