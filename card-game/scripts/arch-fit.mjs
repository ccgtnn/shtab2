import * as tf from '@tensorflow/tfjs-core'
import '@tensorflow/tfjs-backend-cpu'
import {shapes} from './arch-model.mjs'
import {schema} from '../src/ai/model.ts'
import assert from 'node:assert/strict'

// Same full-batch outcome loss as train.ts, backpropagated through N hidden layers.
export async function fit(model,samples){
  assert(samples.length && samples.every(s=>!s.pair))
  await tf.ready()
  const layers=shapes[model.key],n=samples.length,width=layers.at(-1)
  const result=tf.tidy(()=>{
    const x=tf.tensor2d(samples.map(s=>s.x)),y=tf.tensor2d(samples.map(s=>[s.y]))
    const w=model.weights.map((a,i)=>tf.tensor2d(a,[layers[i-1]??schema.length,layers[i]]))
    let v=tf.tensor2d(model.v,[width+1,1])
    const step=.18/n
    for(let epoch=0;epoch<12;epoch++){
      const h=[x]
      for(const layer of w)h.push(tf.tanh(tf.matMul(h.at(-1),layer)))
      const features=tf.concat([h.at(-1),tf.ones([n,1])],1)
      const error=tf.sub(tf.sigmoid(tf.matMul(features,v)),y)
      let back=tf.matMul(error,tf.slice(v,[0,0],[width,1]),false,true)
      v=tf.sub(v,tf.mul(tf.matMul(features,error,true),step))
      for(let i=w.length-1;i>=0;i--){
        const delta=tf.mul(back,tf.sub(1,tf.square(h[i+1])))
        if(i)back=tf.matMul(delta,w[i],false,true)
        w[i]=tf.sub(w[i],tf.mul(tf.matMul(h[i],delta,true),step))
      }
    }
    return {weights:w.map(layer=>Array.from(layer.dataSync())),v:Array.from(v.dataSync())}
  })
  assert([...result.weights,result.v].every(a=>a.every(Number.isFinite)))
  return {...model,...result,generation:model.generation+1}
}
