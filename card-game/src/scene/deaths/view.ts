import {Container,Graphics,MeshSimple,Sprite,type Texture} from 'pixi.js'

// All effects borrow the original portrait. Local coordinates are in rim radii.
export abstract class DeathView extends Container{
  protected light=new Graphics()
  private meshes:MeshSimple[]=[]
  private images:Sprite[]=[]
  protected portrait(texture:Texture){
    const image=this.addChild(new Sprite(texture))
    image.anchor.set(.5,152/320)
    image.scale.set(1/140.5)
    this.images.push(image)
    return image
  }
  protected mesh(texture:Texture,vertices:Float32Array,uvs:Float32Array,indices:Uint32Array){
    const mesh=this.addChild(new MeshSimple({texture,vertices,uvs,indices}))
    this.meshes.push(mesh)
    return mesh
  }
  abstract update(t:number,count:number):void
  dispose(){
    const owned=this.meshes.map(m=>m.geometry)
    for(const image of this.images)image.mask=null
    this.destroy({children:true})
    for(const geometry of owned)geometry.destroy(true)
    this.meshes=[]
    this.images=[]
  }
}

export function portraitUV(vertices:ArrayLike<number>){
  return Float32Array.from(vertices,(v,i)=>((i%2?152:160)+140.5*v)/320)
}
