// Research weights live only in Node and never enter the game archive.
import {features,schema} from '../src/ai/model.ts'
import {shuffleSource} from '../src/release/duelDecks.ts'
import assert from 'node:assert/strict'

export const shapes={A:[32],B:[16],C:[64],D:[64,32],E:[32,16],F:[128,64,32]}
export function create(key,path){
  const random=shuffleSource('1100'),layers=shapes[key]
  const weights=layers.map((n,i)=>Array.from({length:n*(layers[i-1]??schema.length)},()=>random()*.32-.16))
  return {key,path,weights,v:Array(layers.at(-1)+1).fill(0),generation:0}
}

export function probability(model,x){
  const layers=shapes[model.key]
  for(let k=0;k<layers.length;k++){
    const width=layers[k],w=model.weights[k],h=new Float64Array(width)
    for(let i=0;i<x.length;i++){
      const a=x[i]
      if(a!==0)for(let j=0;j<width;j++)h[j]+=a*w[i*width+j]
    }
    for(let j=0;j<width;j++)h[j]=Math.tanh(h[j])
    x=h
  }
  let z=model.v[x.length]
  for(let j=0;j<x.length;j++)z+=x[j]*model.v[j]
  return 1/(1+Math.exp(-z))
}

export function researchScore(model,path){
  if(!model)return
  assert.equal(model.path,path)
  return g=>12*(probability(model,features(g,path))-.5)
}
