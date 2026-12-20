import {armorSound,tones,type LayerFx} from '../domain/actionFx.ts'
import {choices as workshop} from '../creatures/settings.ts'

type Select=(name:string,options:Record<string,string>,value:string,change:(v:string)=>void)=>void
type Slider=(name:string,n:number,min:number,max:number,set:(value:number)=>void,suffix:string)=>void

export function soundFields(layer:LayerFx,second:boolean,update:(value:LayerFx)=>void,
  body:HTMLElement,volume:number,select:Select,slider:Slider){
  select(second?'Звук второго эффекта':'Звук действия',tones,layer.sound,s=>{
    const next={...layer,sound:s as LayerFx['sound']}
    if(s!=='ice')delete next.iceVolume
    delete next.strikeVoice
    delete next.magicVolume
    delete next.boltVoice
    delete next.stormProfile
    if(!armorSound(s))delete next.armorVolume
    delete next.guardVoice
    delete next.breakVoice
    update(next)
  })
  if(armorSound(layer.sound)){
    slider(second?'Громкость брони второго эффекта':'Громкость брони',layer.armorVolume??volume,
      0,100,armorVolume=>update({...layer,armorVolume}),'%')
    if(layer.armorVolume!==undefined){
      const reset=document.createElement('button')
      reset.type='button'
      reset.textContent='Громкость из мастерской'
      reset.onclick=()=>{const next={...layer};delete next.armorVolume;update(next)}
      body.append(reset)
    }
  }
  if(layer.sound==='shield'||layer.sound==='fracture'||layer.sound==='pierce'){
    const voice=layer.sound==='shield'?'guardVoice':'breakVoice'
    select(second?'Звучание брони второго эффекта':'Звучание брони',{'':'По профилю мастерской',...workshop[voice]},layer[voice]??'',v=>{
      const next={...layer}
      if(v==='A'||v==='B'||v==='C')next[voice]=v
      else delete next[voice]
      update(next)
    })
  }
}
