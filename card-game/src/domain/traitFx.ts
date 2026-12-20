export const knights={A:'Арка',B:'Шеврон',C:'Турнирный',D:'Лилия',E:'Капля',F:'Орден'}
export const classic={T1:'Рыцарский',T2:'Бастион',T3:'Крылатый'}
export const shields={...classic,...knights}
export const finishes={plain:'Гладкий',facet:'Грани',satin:'Шлифовка',hammer:'Чеканка',scale:'Чешуя',damask:'Дамаск'}
export const hues={white:'Белый',acid:'Лайм',ivory:'Кость',ice:'Лёд',ruby:'Рубин',orchid:'Аметист',gold:'Золото',jade:'Нефрит',rose:'Роза'}
export const windStyles={A:'Орбита',B:'Переплетение',C:'Вихрь'}
export const directions={cw:'По часовой',ccw:'Против часовой'}
export const windFields=[
    ['windSpeed','Скорость полёта',0,220],['windRadius','Радиус',92,114],['windLength','Длина следа',40,140],
    ['windWidth','Толщина',40,180],['windWave','Размах волны',0,150],['windPower','Яркость',10,100],
    ['windGlow','Свечение',0,100],['windBurst','Импульс',0,150],['windTempo','Темп импульса',40,200]] as const
export const guardFields=[['relief','Глубина рельефа',0,100],['guardWidth','Ширина',90,115],['guardHeight','Высота',90,115]] as const

type NumericKey=typeof guardFields[number][0]|typeof windFields[number][0]
export type TraitOptions=Partial<Record<NumericKey,number>>&{
  finish?:keyof typeof finishes,windColor?:keyof typeof hues,windDirection?:keyof typeof directions
}

export function validTraitOption(visual:string,key:string,value:unknown){
  if(visual!=='taunt'&&visual!=='windfury')return false
  if(typeof value==='string'){
    if(visual==='taunt')return key==='finish'&&Object.hasOwn(finishes,value)
    return key==='windColor'&&Object.hasOwn(hues,value)||key==='windDirection'&&Object.hasOwn(directions,value)
  }
  const fields=visual==='taunt'?guardFields:windFields
  return typeof value==='number'&&Number.isInteger(value)&&fields.some(
    ([id,,min,max])=>key===id&&value>=min&&value<=max)
}
