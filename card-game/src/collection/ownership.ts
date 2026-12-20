import {initialProfile,releaseKey,type Profile} from '../profile/model.ts'
import {profiles} from '../profile/store.ts'
import {includesCard,receive,summary,type Filter} from '../profile/inventory.ts'
import {releaseDecks} from '../release/duelDecks.ts'
import type {Card} from '../domain/cards.ts'

export function ownership(pool:Card[],refresh:()=>void){
  const sample=new URLSearchParams(location.search).get('sample')==='hounds'
  const buttons=document.querySelectorAll<HTMLButtonElement>('.ownership button')
  const title=document.getElementById('setTitle')!
  const meter=document.querySelector<HTMLProgressElement>('#meter')!
  let profile:Profile|undefined,filter:Filter='all',failed=false
  function change(value:Filter){
    filter=value
    for(const b of buttons)b.setAttribute('aria-pressed',String(b.value===filter))
  }
  for(const b of buttons)b.onclick=()=>{change(b.value as Filter);refresh()}
  async function load(){
    if(sample){
      const deck=releaseDecks(pool).find(d=>d.id==='hounds')!
      profile=receive(initialProfile(),deck.cards.map(c=>c.cardId!))
    }else{
      try{profile=(await profiles.read()).data;failed=false}
      catch{profile=undefined;failed=true;change('all')}
    }
    refresh()
  }
  function update(faction:string){
    for(const b of buttons)b.disabled=!profile
    const {owned,total}=summary(profile??initialProfile(),pool,faction)
    title.textContent=failed?'Профиль недоступен':sample?'Демо · Гончие':!total?'Предпросмотр':faction?'Фракция':'Первый выпуск'
    document.getElementById('collected')!.textContent=profile&&total?owned+' / '+total:''
    meter.hidden=!profile||!total
    meter.max=total||1
    meter.value=owned
    const n=profile?.unseen.length
    document.getElementById('unread')!.textContent=n?String(n):''
  }
  function decorate(cards:Card[],root:HTMLElement){
    cards.forEach((card,i)=>{
      const tile=root.children[i],id=card.cardId!
      const tracked=profile&&releaseKey.test(id)
      const count=tracked?profile!.cards[id]??0:0
      const fresh=!!tracked&&profile!.unseen.includes(id)
      const label=tracked?(count?'×'+count:'Нет в коллекции'):''
      tile.querySelector('.face')!.setAttribute('aria-label',['Открыть '+card.name,label,fresh?'Новая':''].filter(Boolean).join(', '))
      tile.classList.toggle('missing',!!tracked&&!count)
      tile.classList.toggle('fresh',fresh)
      if(tracked)tile.setAttribute('data-stock',label)
      else tile.removeAttribute('data-stock')
    })
  }
  function inspect(card:Card,dialog:HTMLDialogElement){
    const id=card.cardId!
    const link=document.createElement('a')
    link.className='menu draft'
    const path=document.documentElement.hasAttribute('data-suite')?'':location.protocol==='file:'?'decks.html':'../decks/'
    link.href=path+'?deck=new&card='+encodeURIComponent(id)
    link.textContent='Создать колоду с картой'
    dialog.append(link)
    if(!profile||!releaseKey.test(id))return
    const info=document.createElement('div')
    info.textContent=(sample?'Демо · ':'')+'В коллекции — '+(profile.cards[id]??0)
    link.before(info)
    if(!profile.unseen.includes(id))return
    const done=sample?Promise.resolve({...profile,unseen:profile.unseen.filter(key=>key!==id)}):
      profiles.seen(id).then(next=>next.data).catch(()=>{failed=true;return profile})
    dialog.addEventListener('close',async()=>{
      profile=await done
      refresh()
    },{once:true})
  }
  window.addEventListener('pageshow',e=>{if(e.persisted&&!sample)void load()})
  return {inspect,decorate,load,update,reset:()=>change('all'),
    matches:(card:Card)=>!profile||includesCard(profile,card.cardId!,filter),
    previews:()=>filter==='all'}
}
