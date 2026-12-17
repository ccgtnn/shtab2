import test from 'node:test'
import assert from 'node:assert/strict'
import {profileData,appearance,writeStyle} from '../src/creatures/rarityEffects.ts'
import {slotSettings} from '../src/creatures/field.ts'

test('desktop wind preset follows rarity, not slot number or phone',()=>{
  const d=profileData(null,'desktop')
  const look=id=>slotSettings(id,d.settings,d.edits,d.count,d.byRarity)
  assert.equal(look(0).windStyle,'C')
  assert.equal(look(0).windSpeed,99)
  assert.equal(look(0).windColor,'gold')
  assert.equal(look(1).windColor,'white')
  d.edits[1].legend=true
  assert.equal(look(1).windColor,'gold')
  d.edits[1].windColor='white'
  assert.equal(look(1).windColor,'white')
  assert.equal(profileData(null,'phone').settings.windfury,false)
})
test('rarity styles preserve switches, counters, independent effects and old saves',()=>{
  const d=profileData('{"settings":{"windSpeed":72,"windfury":false}}','desktop')
  assert.equal(appearance(d.settings,d.byRarity).windSpeed,72)
  writeStyle(d.byRarity,'normal','windfury',{windColor:'white',windLeft:'0',windfury:true})
  writeStyle(d.byRarity,'legend','cloak',{cloakStyle:'B',cloak:true})
  writeStyle(d.byRarity,'normal','taunts',{tauntStyle:'E',taunt:'active'})
  const copy=profileData(JSON.stringify(d),'desktop')
  const normal=appearance({...copy.settings,legend:false},copy.byRarity)
  assert.deepEqual([normal.tauntStyle,normal.taunt,normal.windColor,normal.windLeft,normal.windfury],['E','none','white','2',false])
  const legend=appearance({...copy.settings,legend:true},copy.byRarity)
  assert.equal(legend.cloakStyle,'B')
  assert.equal(legend.cloak,false)
  assert.equal(legend.windColor,'ice')
})
