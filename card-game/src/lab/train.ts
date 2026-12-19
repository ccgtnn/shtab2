import * as tf from '@tensorflow/tfjs-core'
import '@tensorflow/tfjs-backend-cpu'
import {hidden,schema,validate,upgrade,type Model,type Sample} from '../ai/model.ts'

// Full-batch gradient descent for binary cross-entropy. Last output weight is a bias.
export async function train(parent:Model,samples:Sample[]){
  if(!samples.length)throw Error('Нет позиций для обучения')
  parent=upgrade(parent)
  await tf.ready()
  const weights=tf.tidy(()=>{
    const x=tf.tensor2d(samples.map(s=>s.x)),y=tf.tensor2d(samples.map(s=>[s.y]))
    let w=tf.tensor2d(parent.w,[schema.length,hidden]),v=tf.tensor2d(parent.v,[hidden+1,1])
    for(let epoch=0;epoch<12;epoch++){
      const h=tf.tanh(tf.matMul(x,w))
      const augmented=tf.concat([h,tf.ones([samples.length,1])],1)
      const error=tf.sub(tf.sigmoid(tf.matMul(augmented,v)),y)
      const step=.18/samples.length
      const delta=tf.mul(tf.matMul(error,tf.slice(v,[0,0],[hidden,1]),false,true),tf.sub(1,tf.square(h)))
      w=tf.sub(w,tf.mul(tf.matMul(x,delta,true),step))
      v=tf.sub(v,tf.mul(tf.matMul(augmented,error,true),step))
    }
    return {w:Array.from(w.dataSync()),v:Array.from(v.dataSync())}
  })
  return validate({...parent,...weights,generation:parent.generation+1})
}
