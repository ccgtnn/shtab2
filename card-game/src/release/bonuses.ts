import type {Card} from '../domain/cards.ts'
import {creature,spell} from './recipes.ts'

// Created by recipes only. These cards never enter the collectible or discovery pools.
export const rewards={
  sleeper:{kind:'creature',name:'Спящий, Пожиратель миров',attack:15,health:15,cost:8,legend:true,
    faction:'cult',rarity:'legendary',token:true,art:'vb2-cult-24',tribe:'ancient',
    description:'При выходе уничтожает всех остальных существ. В конце вашего хода наносит 5 урона всем противникам.',
    recipe:creature([],{when:'enter',steps:[{action:'destroy',target:'allOthers'}]},
      {when:'turnEnd',steps:[{action:'enemyWave',target:'allEnemies',amount:5}]})}
} satisfies Record<string,Card>
export const inserts={
  nightmare:{kind:'spell',name:'Кошмар',spell:'spark',art:'vb2-cult-25',token:true,cost:1,faction:'cult',
    description:'Получите 2 урона.',recipe:spell({action:'hurtHero',target:'free',amount:2})}
} satisfies Record<string,Card>
