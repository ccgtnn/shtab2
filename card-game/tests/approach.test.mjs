import { test } from 'node:test'
import assert from 'node:assert/strict'
import { approach, arrow, attachment, Bend, defaults, rim, frontNormal, aimAt } from '../src/scene/aim.ts'
import { Guide } from '../src/scene/guide.ts'

const source={x:160,y:410,r:35}, target={x:160,y:130,r:35}
const normal=a=>({x:Math.sin(a),y:Math.cos(a)})
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function route(from,to,n,w=320,h=540,settings=defaults){
  return approach(from,to,n,settings,w,h,new Bend())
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

test('compact cubic turns in one direction and ends radially across the facing half',()=>{
  for(let i=-90;i<=90;i+=5){
    const n=normal(i*Math.PI/180)
    const path=route(source,target,n)
    checkPath(path,target,n,320,540)
    assert.ok(Math.abs(distance(path.start,source)-source.r)<.002)
    assert.ok(path.total<1.35*distance(path.start,path.tip))
    let last=path.at(0)
    for(let k=1;k<=80;k++){
      const next=path.at(path.total*k/80)
      const turn=last.dx*next.dy-last.dy*next.dx
      assert.ok(turn*Math.sign(i)<=1e-6,'inflection')
      assert.ok(last.dx*next.dx+last.dy*next.dy>.96,'abrupt turn')
      last=next
    }
  }
})

test('the entire rear disk is selectable, retaining the entry side past the antipode',()=>{
  const points=[source,target]
  const center=rim(target)
  for(const side of [-1,1]){
    const guide=new Guide()
    let aim,first
    for(let angle=90;angle<=270;angle+=2){
      const p=normal(side*angle*Math.PI/180)
      const cursor={x:center.x+p.x*24,y:center.y+p.y*24}
      aim=aimAt(aim,cursor,cursor,q=>distance(q,target)<=target.r?1:-1,4,points,0)
      assert.equal(aim.id,1)
      guide.draw(points,0,aim,i=>i===1,defaults,320,540)
      const path=guide.shape
      first??=path.tip
      assert.ok(distance(path.tip,first)<1e-6)
      assert.ok(Math.abs(path.tip.x-center.x-side*center.r)<1e-6)
      assert.ok(Math.abs(path.tip.y-center.y)<1e-6)
    }
    guide.reset()
    const n=normal(-side*2.5)
    guide.draw(points,0,{id:1,direction:n},()=>true,defaults,320,540)
    assert.equal(Math.sign(guide.shape.tip.x-center.x),-side)
  }
})

test('short ranges and field boundaries leave room for the pulsing wings',()=>{
  for(const [from,to,w,h] of [
    [source,target,320,Infinity],
    [{x:270,y:380,r:30},{x:26,y:60,r:25},320,420],
    [{x:80,y:400,r:26},{x:290,y:32,r:28},320,480],
    [{x:160,y:205,r:35},target,320,540],
  ]){
    for(let i=0;i<24;i++){
      const n=frontNormal(from,to,normal(i*Math.PI/12))
      const p=route(from,to,n,w,h,{...defaults,head:38,style:'energy'})
      const radial={x:(p.tip.x-to.x)/to.r,y:(p.tip.y-to.y)/to.r}
      checkPath(p,to,radial,w,h)
      assert.ok(radial.x*(from.x-to.x)+radial.y*(from.y-to.y)>=-1e-6)
      for(const wing of [p.left,p.right]){
        const x=p.tip.x+1.12*(wing.x-p.tip.x),y=p.tip.y+1.12*(wing.y-p.tip.y)
        assert.ok(x>=-1e-6&&x<=w+1e-6&&y>=-1e-6&&y<=h+1e-6)
      }
    }
  }
  assert.equal(route(target,target,normal(0)),null)
})

test('free aim and classic retain their original path, settled geometry is reused',()=>{
  const direction=normal(2.8)
  const cursor=attachment(rim(target),direction)
  for(const style of ['classic','arc','energy','segments']){
    const settings={...defaults,style}
    for(const locked of [true,false]){
      const g=new Guide()
      const draw=()=>g.draw([source,target],0,{cursor,id:1,direction},()=>locked,settings,320,540)
      draw()
      const path=g.shape
      g.advance(80,settings)
      draw()
      assert.equal(g.shape,path)
      if(locked && style!=='classic')continue
      const old=arrow(rim(source),cursor,settings,320,540)
      for(const t of [0,.25,.5,1])assert.deepEqual(path.at(t*path.total),old.at(t*old.total))
    }
  }
})
