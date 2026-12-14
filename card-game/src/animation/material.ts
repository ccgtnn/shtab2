export const materials={
  flesh:'Плоть', metal:'Металл', stone:'Камень', shield:'Силовой щит',
}
export type Material=keyof typeof materials
export const creatures=[
  {art:'02',material:'flesh'}, {art:'12',material:'metal'},
  {art:'08',material:'stone'}, {art:'01',material:'shield'},
  {art:'13',material:'metal'}, {art:'17',material:'stone'},
  {art:'06',material:'flesh'},
] as const satisfies readonly {art:string,material:Material}[]
