import cards from '../content/release1/cards.json' with {type:'json'}
import blocks from '../content/release1/blocks.json' with {type:'json'}

// Simulate a proposed batch without claiming any card has passed gameplay tests.
const args=process.argv.slice(2)
const details=args.includes('--all')
const batch=new Set(args.filter(k=>k!=='--all'))
for(const key of batch)if(!Object.hasOwn(blocks,key))throw Error('Неизвестный блок '+key)
const pending=cards.map(c=>({...c,needs:c.needs.filter(k=>!batch.has(k))}))
const ready=pending.filter(c=>!c.needs.length)
const count=cards.filter(c=>!c.needs.length).length
console.log('Кандидаты на проверку механики',count,'из',cards.length)
if(batch.size)console.log('Прогноз после добавления',...batch,'→',ready.length,'(+'+(ready.length-count)+')')
console.log('Нужен картам / последний пробел')
const rows=Object.entries(blocks).map(([key,label])=>{
  const group=pending.filter(c=>c.needs.includes(key))
  return {key,label,total:group.length,last:group.filter(c=>c.needs.length===1).length}
}).filter(r=>r.total).sort((a,b)=>b.last-a.last||b.total-a.total)
for(const r of details?rows:rows.slice(0,12))console.log(r.total,'/',r.last,r.key,'·',r.label)
if(details)for(const c of pending)console.log(c.id,c.name,'—',c.needs.join(', ')||'проверить')
