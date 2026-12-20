import {jewel} from './cardFrame.ts'
import {keywords,tribes} from '../domain/abilityBuilder.ts'
import {schools,type School,type Rarity} from '../domain/factions.ts'
import {wrap,type Kind} from './layout.ts'

export const labels={creature:'Существо',spell:'Заклинание',weapon:'Оружие'}
export type CardType={kind:Kind,tribe?:keyof typeof tribes,school?:School}
export function cardType({kind,tribe,school}:CardType){
  if(kind==='creature'&&tribe)return tribes[tribe]
  if(kind==='spell'&&school&&school!=='none')return labels.spell+' · '+schools[school]
  return labels[kind]
}

const terms=['Боевой клич','Предсмертный хрип','Секрет','Горение','Заморозка',...Object.values(keywords)]
const accents=new RegExp('(?<![а-яё])(?:'+terms.join('|')+')(?![а-яё]):?','giu')
export function emphasis(line:string){
  return line.match(accents)??[]
}

type Pen=CanvasRenderingContext2D
export type Print=CardType&{title:string,description:string,legend:boolean,color:string,rarity?:Rarity}

function divider(ctx:Pen,face:Print,hand:boolean){
  const metal=face.legend?'#ffce78':'#c4d6db'
  const ink=ctx.createLinearGradient(35,0,265,0)
  ink.addColorStop(0,'transparent')
  ink.addColorStop(.5,metal)
  ink.addColorStop(1,'transparent')
  ctx.fillStyle=ink
  ctx.fillRect(35,308,230,1)
  if(face.rarity)return jewel(ctx,face.rarity,metal,hand)
  ctx.save()
  ctx.translate(150,308.5)
  ctx.rotate(Math.PI/4)
  ctx.fillStyle='#06161e'
  ctx.fillRect(-6,-6,12,12)
  ctx.strokeStyle=metal
  ctx.lineWidth=1
  ctx.strokeRect(-5,-5,10,10)
  ctx.fillStyle=face.color
  ctx.fillRect(-3.5,-3.5,7,7)
  ctx.fillStyle='#ffffffac'
  ctx.fillRect(-3.5,-3.5,7,1.5)
  ctx.restore()
}

function descriptionLine(ctx:Pen,line:string,y:number){
  ctx.fillStyle='#f4f6f6'
  const terms=emphasis(line)
  const width=ctx.measureText(line).width
  if(!terms.length||width>222)return ctx.fillText(line,150,y,222)
  ctx.textAlign='left'
  let offset=0,x=150-width/2
  for(const term of terms){
    const at=line.indexOf(term,offset)
    const before=line.slice(offset,at)
    if(before){
      ctx.fillText(before,x,y)
      x+=ctx.measureText(before).width
    }
    ctx.fillStyle='#ffda91'
    ctx.fillText(term,x,y)
    ctx.fillStyle='#f4f6f6'
    x+=ctx.measureText(term).width
    offset=at+term.length
  }
  if(offset<line.length)ctx.fillText(line.slice(offset),x,y)
  ctx.textAlign='center'
}

export function lettering(ctx:Pen,face:Print,hand:boolean){
  ctx.save()
  const measure=(s:string)=>ctx.measureText(s).width
  ctx.shadowColor='#000'
  ctx.shadowBlur=5
  const title=face.title.toUpperCase()
  const max=hand?24:22
  for(let size=max;size>=13;size--){
    ctx.font='bold '+size+'px Georgia, "Times New Roman", serif'
    const width=measure(title)
    if(size>max-2&&width>246&&width*(max-2)/size<=246)continue
    const lines=wrap(title,246,measure)
    if(size>13&&(lines.length>2||lines.some(s=>measure(s)>246)))continue
    const first=lines[0]??''
    const visible=lines.length>2?[first,lines.slice(1).join(' ')]:lines
    ctx.fillStyle=face.legend?'#ffe2a3':'#fff7e6'
    ctx.lineWidth=3
    ctx.lineJoin='round'
    ctx.strokeStyle='#031016'
    visible.forEach((line,i)=>{
      const y=270-(visible.length-1-i)*23
      ctx.strokeText(line,150,y,246)
      ctx.fillText(line,150,y,246)
    })
    break
  }
  ctx.fillStyle=face.rarity?'#c9dfea':face.color
  ctx.font='bold 15px Arial, sans-serif'
  ctx.fillText(cardType(face),150,293,236)
  ctx.shadowBlur=0
  divider(ctx,face,hand)
  for(let px=hand?21:18;px>=11;px--){
    ctx.font=(hand?'bold ':'')+px+'px Arial, sans-serif'
    const body=wrap(face.description,222,measure)
    const leading=px+3
    if(body.length*leading>92&&px>11)continue
    const visible=body.slice(0,Math.floor(92/leading))
    if(visible.length<body.length)visible[visible.length-1]+='…'
    visible.forEach((line,i)=>descriptionLine(ctx,line,362+(i-(visible.length-1)/2)*leading))
    break
  }
  ctx.restore()
}
