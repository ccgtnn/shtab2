import {Container,type Sprite,type DestroyOptions} from 'pixi.js'
import {clamp,deathPose,type Death} from '../animation/death.ts'
import {views} from './deaths/library.ts'
import {DeathView} from './deaths/view.ts'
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
        view=this.addChild(new DeathView(units[d.id].texture,View))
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
