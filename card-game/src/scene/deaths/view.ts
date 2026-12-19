import {Container,Graphics,MeshSimple,Sprite,type Texture} from 'pixi.js'
import type {Stage} from './stage.ts'

type Update=(t:number,count:number)=>void
export class DeathView extends Container{
  update:Update
  private meshes:MeshSimple[]=[]
  private images:Sprite[]=[]
  constructor(texture:Texture,create:(stage:Stage)=>Update){
    super()
    this.update=create({
      graphics:()=>this.addChild(new Graphics()),
      portrait:mask=>{
        const image=this.addChild(new Sprite(texture))
        image.anchor.set(.5,152/320)
        image.scale.set(1/140.5)
        if(mask instanceof Graphics)image.mask=mask
        this.images.push(image)
        return image
      },
      mesh:(vertices,uvs,indices)=>{
        const mesh=this.addChild(new MeshSimple({texture,vertices,uvs,indices}))
        this.meshes.push(mesh)
        return mesh
      }
    })
  }
  dispose(){
    const owned=this.meshes.map(m=>m.geometry)
    for(const image of this.images)image.mask=null
    this.destroy({children:true})
    for(const geometry of owned)geometry.destroy(true)
    this.meshes=[]
    this.images=[]
  }
}
