import * as tf from '@tensorflow/tfjs-core'
import '@tensorflow/tfjs-backend-cpu'
import {hidden,schema,validate,predict,type Model,type Sample} from '../ai/model.ts'

// Full-batch gradient descent for binary cross-entropy. Last output weight is a bias.
export async function train(parent:Model,samples:Sample[],priority=false){
  if(!samples.length)throw Error('Нет позиций для обучения')
  await tf.ready()
  const weights=tf.tidy(()=>{
    const pairs=samples.flatMap(s=>s.pair?[{...s.pair,corrected:s.corrected}]:[])
    const n=samples.length,k=pairs.length
    const base=k?Math.min(4,.5*n/k):0
    // Only the rollout referee marks a correction or a confirmed choice.
    // Limit a priority boost per pair to 1/8 of the batch and all pairs to 1/2 in total.
    const cap=.5*n/Math.max(4,k)
    const extra=priority&&cap>base&&pairs.some(p=>p.corrected!==undefined)
      ?tf.tensor2d(pairs.map(p=>[p.corrected===undefined?0:cap*(p.corrected?1:.5)]))
      :undefined
    const x=tf.tensor2d([...samples.map(s=>s.x),...pairs.map(p=>p.preferred),...pairs.map(p=>p.other)])
    const y=tf.tensor2d(samples.map(s=>[s.y]))
    let w=tf.tensor2d(parent.w,[schema.length,hidden]),v=tf.tensor2d(parent.v,[hidden+1,1])
    for(let epoch=0;epoch<12;epoch++){
      const h=tf.tanh(tf.matMul(x,w))
      const augmented=tf.concat([h,tf.ones([n+2*k,1])],1)
      const logits=tf.matMul(augmented,v)
      let error=tf.sub(tf.sigmoid(k?tf.slice(logits,[0,0],[n,1]):logits),y)
      if(k){
        // Pairwise logistic loss on the difference of logits. Equal and
        // opposite gradients cancel the bias. Cap the weight of rare pairs.
        const gap=tf.sub(tf.slice(logits,[n,0],[k,1]),tf.slice(logits,[n+k,0],[k,1]))
        // Recompute difficulty every epoch. Once the preferred logit leads
        // by 0.08, only the ordinary ranking gradient remains.
        const weight=extra?tf.maximum(base,tf.mul(extra,tf.clipByValue(tf.sub(1,tf.div(gap,.08)),0,1))):base
        const rank=tf.mul(tf.sigmoid(tf.neg(gap)),weight)
        error=tf.concat([error,tf.neg(rank),rank],0)
      }
      const step=.18/samples.length
      const delta=tf.mul(tf.matMul(error,tf.slice(v,[0,0],[hidden,1]),false,true),tf.sub(1,tf.square(h)))
      w=tf.sub(w,tf.mul(tf.matMul(x,delta,true),step))
      v=tf.sub(v,tf.mul(tf.matMul(augmented,error,true),step))
    }
    return {w:Array.from(w.dataSync()),v:Array.from(v.dataSync())}
  })
  return validate({...parent,...weights,generation:parent.generation+1})
}

// Strict preference on the training buffer, not a held-out game score.
export function priorityReport(parent:Model,trained:Model,samples:Sample[]){
  const pairs=samples.flatMap(s=>s.pair&&s.corrected!==undefined?[s.pair]:[])
  const correct=(m:Model)=>pairs.filter(p=>predict(m,p.preferred)>predict(m,p.other)).length
  return {before:correct(parent),after:correct(trained),corrections:samples.filter(s=>s.pair&&s.corrected).length}
}
