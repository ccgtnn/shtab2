type Side=0|1
const capacity=7

// Raw rows keep dead trigger sources and reserve the original places of loans.
export class ArenaRows {
  private rows:number[][]=[[],[]]
  private borrowed=new Set<number>()
  private readonly alive:(id:number)=>boolean
  constructor(alive:(id:number)=>boolean){
    this.alive=alive
  }
  reset(count:number){
    this.borrowed.clear()
    this.rows=[0,1].map(side=>Array.from({length:count},(_,i)=>side*count+i))
  }
  copyFrom(source:ArenaRows){
    this.rows=source.rows.map(row=>row.slice())
    this.borrowed=new Set(source.borrowed)
  }
  setup(side:Side,length:number,init:(id:number,index:number)=>void){
    this.rows[side].length=length
    this.rows[side].forEach(init)
  }
  reverse(){this.rows.reverse()}
  visible(side:Side){
    return this.rows[side].filter(id=>this.alive(id)&&(!side||!this.borrowed.has(id)))
  }
  friendly(id:number){return this.rows[0].includes(id)}
  room(side:Side){
    return capacity-this.rows[side].filter(this.alive).length
  }
  withdraw(id:number){
    const row=this.rows[this.friendly(id)?0:1]
    const index=row.indexOf(id)
    if(index<0||!this.alive(id))return false
    row.splice(index,1)
    this.forgetControl(id)
    return true
  }
  forgetControl(id:number){
    if(!this.borrowed.delete(id))return
    const index=this.rows[1].indexOf(id)
    if(index>=0)this.rows[1].splice(index,1)
  }
  canTakeControl(id:number,side:Side,reserved=0){
    if(!this.visible(side?0:1).includes(id))return false
    // Reclaiming a loan uses the already reserved place.
    return this.room(side)+(side&&this.borrowed.has(id)?1:0)>reserved
  }
  takeControl(id:number,side:Side,temporary:boolean){
    if(temporary&&side!==0||!this.canTakeControl(id,side))return false
    const from=this.rows[side?0:1]
    if(temporary){
      this.borrowed.add(id)
      this.rows[0].push(id)
    }else{
      from.splice(from.indexOf(id),1)
      if(!this.borrowed.delete(id))this.rows[side].push(id)
    }
    return true
  }
  returnControl(){
    const returned:number[]=[]
    for(const id of this.borrowed){
      if(!this.alive(id)){this.forgetControl(id);continue}
      this.rows[0].splice(this.rows[0].indexOf(id),1)
      this.borrowed.delete(id)
      returned.push(id)
    }
    return returned
  }
  private insertionIndex(slot:number){
    const visible=this.visible(0)
    if(visible.length>=capacity||!Number.isInteger(slot)||slot<0||slot>visible.length)return -1
    return slot===visible.length?this.rows[0].length:this.rows[0].indexOf(visible[slot])
  }
  canInsert(slot:number){
    return this.insertionIndex(slot)>=0
  }
  insert(id:number,slot:number){
    const index=this.insertionIndex(slot)
    if(index<0)return false
    this.rows[0].splice(index,0,id)
    return true
  }
  append(side:Side,id:number){
    if(this.room(side)<=0)return false
    this.rows[side].push(id)
    return true
  }
  spawnAfter(source:number,id:number){
    const side=this.friendly(source)?0:1,row=this.rows[side],index=row.indexOf(source)
    if(index<0||this.room(side)<=0)return
    row.splice(index+1,0,id)
    return side
  }
}
