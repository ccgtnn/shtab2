import test from 'node:test'
import assert from 'node:assert/strict'
import {appearance} from '../src/arena/appearance.ts'
import {abilities,unitBox} from '../src/arena/inspect.ts'
import {board,read} from '../src/arena/layout.ts'
import {storageKey} from '../src/creatures/settings.ts'

test('use the mobile workshop appearance without importing statuses or changing the poison flask',()=>{
  const {unit,hero}=appearance(key=>{
    if(key===storageKey('phone'))return JSON.stringify({settings:{poisonIcon:'C',poisonSize:113,bleed:true,glow:23}})
    if(key==='voidbreakers.sandbox.heroes.phone')return JSON.stringify({frame:108,freeze:true})
    assert.fail(key)
  })
  assert.deepEqual([unit.poisonIcon,unit.poisonSize,unit.bleed,unit.glow],['B',113,false,23])
  assert.equal(hero.freeze,false)
  assert.equal(hero.frame,108)
  assert.equal(appearance(()=>null).unit.poisonIcon,'B')
})

test('preview fits beside either row at all roster sizes',()=>{
  for(const [w,h] of [[320,568],[390,844],[1280,720],[940,510]]){
    for(let n=1;n<=7;n++){
      const b=board(w,h,{...read(null,w<h?'phone':'desktop'),ally:n,foe:n})
      for(const side of b.sides)for(const p of side.row){
        const {x,y,width,height}=unitBox(b,p)
        assert.ok(x>=width/2&&x+width/2<=w&&y>=height/2&&y+height/2<=h)
        if(w>=940)assert.ok(Math.abs(x-p.x)>width/2+p.r)
      }
    }
  }
})
test('unit card reports current abilities and armor without inactive effects',()=>{
  const text=abilities({armor:3,divine:false,poison:true,rattle:2})
  assert.match(text,/Яд/)
  assert.match(text,/Броня 3/)
  assert.match(text,/2 урона/)
  assert.doesNotMatch(text,/щит/)
})
