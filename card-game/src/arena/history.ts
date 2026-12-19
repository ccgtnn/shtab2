import type {Draw} from '../domain/duel.ts'
import type {Protection,Damage as Loss} from '../domain/creatureStates.ts'
import type {Hit} from '../animation/arena.ts'

type Played={name:string,cost:number,continuation?:boolean}
type Damage=number|Protection|Loss
function describeLoss(loss:Loss|undefined,amount:number):Damage{
  if(!loss)return amount
  return loss.block??(loss.armor||loss.poison?loss:loss.hp)
}
type Event=
  | {kind:'step',text:string}
  | {kind:'draw',name:string,ally:boolean,result:Draw|'miss',loss:number}
  | {kind:'turn',number:number,seat:number,draw:Draw,loss:number}
  | {kind:'armor',name:string,ally:boolean,amount:number}
  | {kind:'freeze',target:string,spell?:Played}
  | {kind:'cry',effect:'heal'|'boost'|'destroy',target:string,amount:number}
  | {kind:'heal',name?:string,ally:boolean,amount:number}
  | {kind:'rattle',ally:boolean,slot:number,damage:Damage,targetSlot?:number}
  | {kind:'tokens',ally:boolean,slot:number,name:string,count:number,requested:number}
  | {kind:'rebirth',ally:boolean,slot:number}
  | {kind:'summon',card:Played}
  | {kind:'attack',hero:boolean,damage:Damage,counter:Damage}
  | {kind:'spell',card:Played,contacts:{slot:number,ally:boolean,damage:Damage}[],area:boolean,silence:boolean,frost:boolean}

export class BattleHistory {
  private events:Event[]=[]
  private spellLog?:Extract<Event,{kind:'spell'}>
  step(text:string){this.events.push({kind:'step',text})}
  draw(name:string,ally:boolean,result:Draw|'miss',loss:number){this.events.push({kind:'draw',name,ally,result,loss})}
  turn(number:number,seat:number,draw:Draw,loss:number){
    const entry={kind:'turn' as const,number,seat,draw,loss}
    this.events.push(entry)
    return entry
  }
  cry(effect:'heal'|'boost'|'destroy',target:string,amount=0){
    this.events.push({kind:'cry',effect,target,amount})
  }
  armor(name:string,ally:boolean,amount:number){this.events.push({kind:'armor',name,ally,amount})}
  freeze(target:string,spell?:Played){this.events.push({kind:'freeze',target,spell})}
  heal(ally:boolean,amount:number,name?:string){this.events.push({kind:'heal',ally,amount,...(name?{name}:{})})}
  clear(){this.events=[];this.spellLog=undefined}
  tokens(ally:boolean,slot:number,name:string,count:number,requested:number){
    this.events.push({kind:'tokens',ally,slot,name,count,requested})
  }
  rattle(ally:boolean,slot:number,loss:Loss,targetSlot?:number){
    this.events.push({kind:'rattle',ally,slot,targetSlot,damage:describeLoss(loss,loss.hp)})
  }
  rebirth(ally:boolean,slot:number){this.events.push({kind:'rebirth',ally,slot})}
  summon({name,cost}:Played){this.events.push({kind:'summon',card:{name,cost}})}
  attack(hit:Hit,damage:number,hero:number){
    this.events.push({kind:'attack',hero:hit.to===hero,damage:describeLoss(hit.direct,damage),counter:describeLoss(hit.reply,hit.counter)})
  }
  spell(cast:Played & {rows:number[][],frost?:boolean},hit:Hit,hero:number){
    const {index,damage,storm}=hit.pulse!
    if(!index){
      this.spellLog={kind:'spell',card:{name:cast.name,cost:cast.cost,continuation:cast.continuation},frost:!!cast.frost,area:!!cast.frost||storm?.spell==='tempest',silence:!!hit.pulse?.silence,contacts:[]}
      this.events.push(this.spellLog)
    }
    const last=this.spellLog
    if(last){
      const ally=!!hit.pulse?.friendlySpell||cast.rows[0].includes(hit.to)
      const slot=hit.to===hero?0:1+cast.rows[ally?0:1].indexOf(hit.to)
      last.contacts.push({slot,ally,damage:describeLoss(hit.direct,damage)})
    }
  }
  sections(){
    const turns:{title:string,lines:string[]}[]=[]
    for(const event of this.events){
      if(event.kind==='turn')turns.push({title:describe(event),lines:[]})
      else{
        if(!turns.length)turns.push({title:'',lines:[]})
        turns.at(-1)!.lines.push(describe(event))
      }
    }
    return turns.reverse()
  }
  lines(){return this.events.map(describe).reverse()}
}

function result(damage:Damage){
  if(typeof damage==='object'){
    const {armor,hp,poison}=damage
    return (armor?' −'+armor+' брони':'')+(hp?' −'+hp+' ОЗ':'')+(poison?' · гибель от яда':'')
  }
  return typeof damage==='number'?' −'+damage:damage==='divine'?' — щит снят':' — неуязвимость'
}
function describe(event:Event){
  if(event.kind==='step')return event.text
  if(event.kind==='draw')return event.name+' · '+(event.ally?'':'соперник · ')+
    (event.result==='card'?'добор +1':event.result==='burn'?'карта сгорела':event.result==='miss'?'нет подходящей карты':'усталость −'+event.loss)
  if(event.kind==='turn')return 'Ход '+event.number+' · Игрок '+(event.seat+1)+
    (event.draw==='burn'?' · рука полна, карта сгорела':event.draw==='fatigue'?' · усталость −'+event.loss:'')
  if(event.kind==='cry'){
    const result=event.effect==='destroy'?'уничтожение':event.effect==='boost'?'+'+event.amount+' к атаке до конца хода':
      event.amount?'+'+event.amount+' ОЗ':'здоровье полное'
    return 'Боевой клич · '+event.target+' · '+result
  }
  if(event.kind==='armor')return event.name+' · '+(event.ally?'наш герой':'герой соперника')+' +'+event.amount+' брони'
  if(event.kind==='freeze')return (event.spell?event.spell.name+' · −'+event.spell.cost+' маны':'Боевой клич')+' · заморозка · '+event.target
  if(event.kind==='heal')return (event.name??'Похищение жизни')+' · '+(event.ally?'наш герой':'герой соперника')+' +'+event.amount+' ОЗ'
  if(event.kind==='rebirth'||event.kind==='rattle'||event.kind==='tokens'){
    const unit=(event.ally?'союзник':'враг')+' №'+event.slot
    if(event.kind==='rebirth')return 'Перерождение · '+unit+' · 1 ОЗ'
    const prefix='Предсмертный хрип · '+unit+' → '
    if(event.kind==='tokens')return prefix+event.name+' ×'+event.count+(event.count<event.requested?' · ряд заполнен':'')
    const target=event.targetSlot?(event.ally?'враг':'союзник')+' №'+event.targetSlot:event.ally?'герой соперника':'наш герой'
    return prefix+target+result(event.damage)
  }
  if(event.kind==='attack')return 'Удар по '+(event.hero?'герою':'отряду')+result(event.damage)+
    (event.counter?' · ответ'+result(event.counter):'')
  const {name,cost}=event.card
  const prefix=event.card.continuation||name==='Боевой клич'&&!cost?name:name+' · −'+cost+(cost===1?' мана':' маны')
  if(event.kind==='summon')return prefix
  if(event.silence){
    const {slot,ally,damage}=event.contacts[0]
    return prefix+' · '+(ally?'союзник':'враг')+' №'+slot+' · немота'+result(damage)
  }
  if(event.frost){
    const targets=event.contacts.map(({slot,damage})=>(slot?'№'+slot:'герой')+(damage===0?'':result(damage)))
    return prefix+' · заморозка · '+targets.join(', ')
  }
  if(event.area&&event.contacts.every(c=>typeof c.damage==='number'&&c.damage===event.contacts[0].damage))return prefix+' · отряды соперника ('+event.contacts.length+') · по −'+event.contacts[0].damage
  return prefix+' · '+event.contacts.map(({slot,damage,ally})=>(ally?'свой ':'')+(slot?'отряд №'+slot:'герой')+result(damage)).join(event.area?' · ':' → ')
}
