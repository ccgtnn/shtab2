import {upcoming} from './upcoming.ts'

// Persisted IDs must survive reordering. Slots 21+ are reserved for non-deck entries.
const offsets={sun:100,growth:120,mirage:140,cult:160,flawless:180} as const
export const secondCatalog=upcoming.flatMap(row=>{
  const [art,faction,kind]=row
  const slot=Number(art.slice(-2))
  if(slot>20)return []
  if(!Number.isInteger(slot)||slot<1||!art.startsWith('vb2-'+faction+'-')||
    kind==='token'||kind==='hero'||kind==='power')throw Error('Некорректная карта выпуска · '+art)
  const number=offsets[faction]+slot
  return [{row,id:`VB-B2000${number}` as const,releaseId:'VB2-'+number}]
})
export const secondArt=new Map<string,string>()
for(const {id,row} of secondCatalog){
  if(secondArt.has(id))throw Error('Повтор ID · '+id)
  secondArt.set(id,row[0])
}
