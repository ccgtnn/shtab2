import {castSpecial,offerings} from './reinforcement.ts'
import {isCombined} from '../domain/effects/combined.ts'
import {resolveCombined} from './combined.ts'
import {resolveMana} from './mana.ts'
import {accepts,spellEligible} from './targets.ts'
import {frostPool} from './frostGroup.ts'
import {canOffer,offerCards} from './cardChoice.ts'
import {grow} from './recipe.ts'
import type {Card} from '../domain/cards.ts'
import type {Step} from '../domain/effects/model.ts'
import {qualifies} from '../domain/effects/graveyard.ts'
import {automaticHit} from '../domain/effects/runtime.ts'
import type {Match} from './match.ts'
import type {CastState} from './spells.ts'
import {targetsFor,launchHits} from './area.ts'
import {copyCards,copyPool} from './cardCopy.ts'
import {createUnits} from './creation.ts'
import {destroyPool,resolveDestroy} from './destruction.ts'
import {applyGroup,recipients} from './groupStats.ts'
import {sequenceRun} from './sequence.ts'

// Preview must not roll a random choice or include the card about to leave the hand.
export function blockedSpell(g:Match,id:number,s?:Step){
  if(!s||!('action' in s))return
  const hero=g.arena.ownHero
  switch(s.action){
    case 'reinforce':
      if(s.mode==='revenge'&&!offerings(g).length)return 'Нет союзника для жертвы'
      break
    case 'secret':return g.secrets.reason(hero,g.hand.cards.find(c=>c.id===id)!.card)
    case 'summonQuest':return g.quests.reason(g,hero)
    case 'prey':case 'skipDraw':case 'sacrificeDraw':case 'destroyShuffle':case 'hurtBuff':case 'killHeal':{
      const recipe=g.hand.cards.find(c=>c.id===id)?.card.recipe
      return [...g.arena.row(0),...g.arena.row(1)].some(to=>accepts(g,'creature',to)&&spellEligible(g,to,recipe))?undefined:'Нет подходящих целей'
    }
    case 'pickTop':return g.player?.remaining?undefined:'Колода пуста'
    case 'weaponBuff':return g.gear.slot(g.gear.seat(g,true))?undefined:'Нет оружия'
    case 'markVolley':case 'damageSpawn':return g.arena.row(1).length?undefined:'Нет вражеских существ'
    case 'armorVolley':
      return g.arena.row(0).length||g.arena.row(1).length?undefined:'На поле нет существ'
    case 'markDraw':
    case 'control':{
      if(s.action==='control'&&!g.arena.room(0))return 'В ряду уже семь отрядов'
      const recipe=g.hand.cards.find(c=>c.id===id)?.card.recipe
      return g.arena.row(1).some(to=>accepts(g,'creature',to)&&spellEligible(g,to,recipe))?undefined:s.action==='control'?'Нет целей для захвата':'Нет целей для метки'
    }
    case 'freezeGroup':return frostPool(g,s).length?undefined:'Нет целей для заморозки'
    case 'chooseCard':
      if(!canOffer(g,s,id))return 'Нет карт для выбора'
      break
    case 'copyCards':
      if(!copyPool(g,s,true,{hand:id}).length)return 'Нет подходящих карт для копирования'
      break
    case 'create':
      if(s.zone==='board'&&!g.arena.room(0)&&!('token' in s&&s.beforeBuff&&g.arena.row(0).length))return 'В ряду уже семь отрядов'
      if('grave' in s&&!g.graveyard.some(x=>qualifies(x,hero,s.grave)))return 'На кладбище нет подходящих существ'
      break
    case 'groupStats':
      if(!recipients(g,s,hero).length)return 'Нет подходящих целей'
      break
    case 'destroy':
      if(!destroyPool(g,s,hero).length)return 'Нет подходящих целей'
      break
    case 'damage':
      if(automaticHit(s)&&!targetsFor(g,s,hero).length)return 'Нет подходящих целей'
  }
}

// Resolve hand-dependent operations after payment. Projectile spells keep their original launch path.
export function afterPayment(g:Match,card:Extract<Card,{kind:'spell'}>,to:number,cost:number):undefined|(()=>CastState|void){
  const s=card.recipe?.effects[0]?.steps[0]
  if(!s||!('action' in s))return
  if(s.action==='reinforce')return ()=>castSpecial(g,s.mode,card,to,cost)
  if(isCombined(s))return ()=>resolveCombined(g,s,card,cost,to)
  switch(s.action){
    case 'mana':return ()=>resolveMana(g,s,card)
    case 'secret':return ()=>{} // PlayHistory arms the secret on successful payment.
    case 'armorVolley':return ()=>{
      const a=g.arena,hero=a.ownHero,rows=[a.row(0),a.row(1)]
      const ids=rows.flat()
      launchHits(g,hero,ids,s.amount+g.spellPower)
      let offered=false
      const resume=()=>{
        if(offered||a.closed)return false
        const survivors=ids.filter(id=>a.shown[id]>0)
        const armor=g.states.get(hero).armor??0
        if(!survivors.length||armor<s.armor)return false
        offered=true
        const damage=s.extra+g.spellPower
        g.decisions.open({
          cards:[card],confirmation:{title:'Второй залп',detail:
            'Ваши существа — '+a.row(0).length+' · Вражеские — '+a.row(1).length+'\nБроня героя при оплате   '+armor+' → '+(armor-s.armor)},
          action:'Потратить '+s.armor+' брони',skip:'Сохранить броню',
          description:'Нанести ещё '+damage+' урона всем выжившим существам обеих сторон?'
        },()=>{
          const current=g.states.get(hero).armor??0
          if(current<s.armor||!launchHits(g,hero,survivors,damage))return
          g.states.grant(hero,{armor:current-s.armor})
          g.history.step(card.name+' · потрачено брони '+s.armor)
        })
        return true
      }
      return {rows,name:card.name,cost,continuation:true,resume}
    }
    case 'markDraw':return ()=>{
      const mark={owner:g.arena.ownHero,amount:s.amount,name:card.name}
      g.states.grant(to,{drawMarks:[...(g.states.get(to).drawMarks??[]),mark]})
      g.history.step(card.name+' · метка на цели №'+(g.arena.row(1).indexOf(to)+1))
    }
    case 'control':return ()=>{
      if(s.target!=='chosenUnit'||!g.arena.takeControl(to,0,s.duration==='turn',s.ready))return
      if(s.ready)g.justSummoned.delete(to)
      else g.justSummoned.add(to)
      g.rowChanged()
      g.history.step(card.name+' · '+(g.arena.card(to)?.name??'Существо')+' переходит под ваш контроль'+(s.duration==='turn'?' до конца хода':''))
    }
    case 'chooseCard':return ()=>offerCards(g,s)
    case 'copyCards':return ()=>{copyCards(g,s,true)}
    case 'groupStats':return ()=>{applyGroup(g,s,g.arena.ownHero)}
    case 'destroy':return ()=>{resolveDestroy(g,s,g.arena.ownHero,to)}
    case 'create':return ()=>{
      if('token' in s&&s.beforeBuff)applyGroup(g,{action:'groupStats',target:'allUnits',duration:'board',
        filter:{side:'ally',health:'any'},attack:s.beforeBuff,health:s.beforeBuff},g.arena.ownHero)
      const draw='token' in s&&!g.arena.row(0).length?s.emptyDraw:0
      createUnits(g,s,true,undefined,to)
      if(draw)g.drawCards({action:'draw',target:'deck',amount:draw},true,card.name)
    }
    case 'setAttack':return ()=>{
      const before=g.arena.power(to)
      const value=s.from==='hp'?g.arena.shown[to]:g.arena.maxHealth(to)
      g.states.grant(to,{attackOverride:{from:s.from,negative:value<before}})
      g.history.step(card.name+' · атака '+before+' → '+g.arena.power(to)+' до конца хода')
    }
    case 'health':return ()=>{
      grow(g,to,s.amount)
      if(s.enemyWard){
        g.states.protectFromEnemySpells(to,g.arena.ownHero)
        g.history.step(card.name+' · защита от вражеских заклинаний до начала следующего хода заклинателя')
      }
    }
    case 'draw':return ()=>{g.drawCards(s,true,card.name)}
    case 'sequence':return ()=>{
      const rows=[g.arena.row(0),g.arena.row(1)]
      const resume=sequenceRun(g,s,to,card.spell,card.name,rows)
      if(resume())return {rows,name:card.name,cost,continuation:true,resume}
    }
  }
}
