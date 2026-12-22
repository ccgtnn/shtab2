import test from 'node:test'
import assert from 'node:assert/strict'
import {heroPower} from '../src/arena/heroPower.ts'
import {paintPower} from '../src/scene/heroIcons.ts'

test('only Legions, College, Arcanum and Cult use the new hero illustrations',()=>{
  const atlas={naturalWidth:640}
  const original=['flawless','mirage','growth','sun']
  const images=new Map(original.map(f=>['vb2-'+f+'-22',f]))
  function draw(faction){
    let call
    paintPower({drawImage:(...args)=>{call=args}},atlas,heroPower(faction),images)
    return call
  }
  for(const [faction,x,y] of [['legions',0,0],['college',160,0],['arcanum',320,0],['cult',0,160]]){
    assert.deepEqual(draw(faction),[atlas,x,y,160,160,-32,-32,64,64])
  }
  for(const faction of original)assert.deepEqual(draw(faction),[faction,-32,-32,64,64])
})
