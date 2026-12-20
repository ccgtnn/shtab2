import {boltVoices,stormProfiles,spellVariant,magicSchool} from '../domain/magicFx.ts'
import type {LayerFx} from '../domain/actionFx.ts'
import type {CardArt} from '../workshop/cardArt.ts'

type Select=(name:string,options:Record<string,string>,value:string,change:(v:string)=>void)=>void
type Slider=(name:string,n:number,min:number,max:number,set:(value:number)=>void,suffix:string)=>void
export function magicFields(body:HTMLElement,art:CardArt,fx:LayerFx,second:boolean,update:(fx:LayerFx)=>void,select:Select,slider:Slider){
  if(!magicSchool(fx.visual)&&!magicSchool(fx.sound))return
  const suffix=second?' второго эффекта':''
  const look=art.style.magic(fx)
  if(magicSchool(fx.visual))slider('Интенсивность магии'+suffix,look.intensity,0,150,magicIntensity=>update({...fx,magicIntensity}),'%')
  if(magicSchool(fx.sound))slider('Громкость магии'+suffix,look.volume,0,100,magicVolume=>update({...fx,magicVolume}),'%')
  if(fx.sound==='lightning'){
    function choice(key:'boltVoice'|'stormProfile',label:string,options:Record<string,string>,fallback:string){
      select(label+suffix,{'':'Профиль · '+fallback,...options},fx[key]??'',value=>{
        const next={...fx}
        if(value)Object.assign(next,{[key]:value})
        else delete next[key]
        update(next)
      })
    }
    const base=art.style.magic({...fx,boltVoice:undefined,stormProfile:undefined})
    if(spellVariant(fx,fx.sound)==='bolt')choice('boltVoice','Звук попадания',boltVoices,boltVoices[base.boltVoice])
    choice('stormProfile','Микс грозы',stormProfiles,base.levels?'Из песочницы':'Баланс')
  }
  if(fx.magicIntensity!==undefined||fx.magicVolume!==undefined||fx.boltVoice||fx.stormProfile){
    const reset=document.createElement('button')
    reset.type='button'
    reset.textContent='Вернуть профиль магии'+suffix
    reset.onclick=()=>{
      const next={...fx}
      delete next.magicIntensity
      delete next.magicVolume
      delete next.boltVoice
      delete next.stormProfile
      update(next)
    }
    body.append(reset)
  }
}
