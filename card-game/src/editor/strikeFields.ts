import {strikeFields,routeFields,bodies,modes,type StrikeProfile} from '../domain/strikeFx.ts'
import {tones} from '../domain/combatFx.ts'
import type {LayerFx} from '../domain/actionFx.ts'
import type {CardArt} from '../workshop/cardArt.ts'

type Select=(name:string,options:Record<string,string>,value:string,change:(v:string)=>void)=>void
type Slider=(name:string,n:number,min:number,max:number,set:(value:number)=>void,suffix:string,step:number)=>void
export function strikeControls(body:HTMLElement,art:CardArt,fx:LayerFx,second:boolean,update:(fx:LayerFx)=>void,select:Select,slider:Slider){
  const suffix=second?' второго эффекта':''
  if(fx.visual==='strike'){
    const {params,route,body:material}=art.style.strike(fx)
    const set=(patch:StrikeProfile)=>update({...fx,strike:{...fx.strike,...patch}})
    select('Материал удара'+suffix,bodies,material,
      v=>set({material:v as StrikeProfile['material']}))
    select('Траектория'+suffix,modes,route.mode,v=>set({mode:v as StrikeProfile['mode']}))
    const current={...params,...route}
    for(const [k,label,min,max,step,unit] of [...strikeFields,...routeFields]){
      if(k==='bend'&&route.mode!=='arc')continue
      slider(label+suffix,current[k],min,max,n=>set({[k]:n}),unit,step)
    }
    body.append('Контакт'+suffix+' через '+(params.windup+params.dash)+' мс. Цвет задаёт след.')
  }
  if(fx.sound==='strike'){
    select('Звучание удара'+suffix,{'':'По материалу',...tones},fx.strikeVoice??'',v=>{
      const next={...fx}
      if(v)next.strikeVoice=v as LayerFx['strikeVoice']
      else delete next.strikeVoice
      update(next)
    })
  }
  if(fx.strike||fx.strikeVoice){
    const reset=document.createElement('button')
    reset.type='button'
    reset.textContent='Вернуть профиль удара'+suffix
    reset.onclick=()=>{
      const next={...fx}
      delete next.strike
      delete next.strikeVoice
      update(next)
    }
    body.append(reset)
  }
}
