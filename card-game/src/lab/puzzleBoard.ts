import type {Match} from '../arena/match.ts'
import {heroPower,powerCost} from '../arena/heroPower.ts'
import {heroFace} from '../shared/heroFace.ts'
import {artPath} from '../domain/gallery.ts'

export function control(text:string,click:()=>void){
  const el=document.createElement('button')
  el.textContent=text
  el.onclick=click
  return el
}

type Pick=(source:string,label:string,description:string,target?:number)=>void
export function drawBoard(g:Match,ready:Set<string>,targets:Set<number>,selected:string,pick:Pick){
  const a=g.arena,d=g.duel!
  function piece(key:string,name:string,info:string,art?:string,id?:number){
    const el=control('',()=>pick(key,name,info,id))
    el.title=name+' · '+info
    el.dataset.source=key
    if(id!==undefined)el.dataset.target=String(id)
    el.className=id===undefined?'in-hand':'on-board'
    if(ready.has(key))el.classList.add('ready')
    if(selected===key)el.classList.add('selected')
    if(id!==undefined&&targets.has(id))el.classList.add('target')
    if(art)el.style.backgroundImage='url("'+import.meta.env.BASE_URL+'art/'+artPath(art)+'")'
    return el
  }
  for(const side of [1,0] as const){
    const p=side?d.rival:d.active,h=side?a.enemyHero:a.ownHero
    const zone=document.getElementById(side?'foes':'allies')!
    const hero=document.createElement('div'),row=document.createElement('div')
    hero.className='hero'
    row.className='row'
    const gear=g.gear.slot(p.seat),armor=g.states.get(h).armor||0
    const name=side?'Противник':'Ваш герой'
    const face=piece('a'+h,name,gear?gear.weapon.name+' · прочность '+gear.remaining:'Без оружия',heroFace(p,p.seat),h)
    face.textContent=a.power(h)+' / '+a.shown[h]
    face.setAttribute('aria-label',name+' '+face.textContent)
    hero.append(name,face,'Броня '+armor)
    if(!side){
      const power=heroPower(p.faction)!
      const ability=piece('power',power.name,power.description)
      ability.textContent=power.name+' · '+powerCost
      hero.append(' · Мана '+g.hand.mana+'/'+p.maximum,ability)
    }
    for(const id of a.row(side)){
      const card=a.card(id)!,s=g.states.get(id)
      const flags=[s.marked&&'Метка',s.taunt&&'Провокация',s.freeze&&'Заморозка',s.divine&&'Щит',s.barrier&&'Барьер',
        s.cloak&&'Маскировка',s.burn&&'Горение '+s.burn,s.armor&&'Броня '+s.armor].filter(Boolean).join(' · ')
      const unit=piece('a'+id,card.name,[flags,card.description].filter(Boolean).join('. '),card.art,id)
      unit.textContent=a.power(id)+' / '+a.shown[id]
      unit.setAttribute('aria-label',card.name+' '+unit.textContent)
      if(flags)unit.dataset.effect=flags
      row.append(unit)
    }
    if(!row.childElementCount)row.textContent='Ряд пуст'
    zone.replaceChildren(...(side?[hero,row]:[row,hero]))
  }
  const palm=document.getElementById('palm')!
  palm.replaceChildren()
  for(const {id,card} of g.hand.cards){
    const stats=card.kind==='spell'?'':card.attack+' / '+(card.kind==='weapon'?card.durability:card.health)
    const el=piece('c'+id,card.name,stats+' '+card.description,card.art)
    el.textContent=card.name
    el.dataset.cost=String(g.hand.cost(card))
    el.setAttribute('aria-label',card.name+' · '+el.dataset.cost+' маны')
    palm.append(el)
  }
}
