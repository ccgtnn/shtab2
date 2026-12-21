import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {validate} from '../src/ai/model.ts'

export function rolloutReference(path){
  const read=name=>readFileSync(new URL('../docs/rollout-study/'+name,import.meta.url))
  const {learning}=JSON.parse(read('results.json')).rounds.find(r=>r.learning.path===path)
  const snapshots=JSON.parse(gunzipSync(read(path+'.json.gz')))
  assert.equal(snapshots.length,4)
  for(const [i,s] of snapshots.entries()){
    assert.equal(s.games,(i+1)*250)
    assert.equal(validate(s.model).path,path)
    assert.equal(s.model.generation,s.games/50)
  }
  return {learning,snapshots}
}
