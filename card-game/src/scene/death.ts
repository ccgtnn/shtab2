import {Container,type Sprite,type DestroyOptions} from 'pixi.js'
import {clamp,deathPose,type Death} from '../animation/death.ts'
import type {DeathView} from './deaths/view.ts'
import {Shatter} from './deaths/break.ts'
import {Burn} from './deaths/burn.ts'
import {Mist} from './deaths/mist.ts'
import {Singularity} from './deaths/void.ts'
import {Ascension} from './deaths/rise.ts'
import {Rift} from './deaths/rift.ts'
import {Ice} from './deaths/ice.ts'
import {BloodMist} from './deaths/blood.ts'
import {Storm} from './deaths/storm.ts'
import {Shadow} from './deaths/shadow.ts'

const views={
  break:Shatter,burn:Burn,mist:Mist,void:Singularity,rise:Ascension,rift:Rift,
  ice:Ice,blood:BloodMist,storm:Storm,shadow:Shadow,
}

export class DeathLayer extends Container{
  private views=new Map<Death,DeathView>()
  override destroy(options?:DestroyOptions){
    this.sync([],[])
    super.destroy(options)
  }
  sync(deaths:Death[],units:Sprite[]){
    for(const [d,view] of this.views){
      if(deaths.includes(d))continue
      view.dispose()
      this.views.delete(d)
    }
    for(const d of deaths){
      let view=this.views.get(d)
      if(!view){
        const View=views[d.kind]
        view=this.addChild(new View(units[d.id].texture))
        view.scale.set(d.r)
        this.views.set(d,view)
      }
      const {x,y,angle}=deathPose(d)
      view.position.set(x,y)
      view.rotation=angle
      view.update(clamp(d.age/d.duration),Math.min(36,Math.round(d.density*.24)))
    }
  }
}
