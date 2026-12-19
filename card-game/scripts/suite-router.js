// Only bundled pages may supply markup. Keep search and hash intact for trials and decks.
document.addEventListener('DOMContentLoaded',()=>{
  const {pages,assets}=JSON.parse(document.getElementById('bundle').textContent)
  const params=new URLSearchParams(location.search)
  const key=params.has('deck')?'decks':params.get('screen')??'menu'
  const page=Object.hasOwn(pages,key)?pages[key]:pages.menu
  const html=page.replace(/@@VB_ASSET_(\d+)@@/g,(_,index)=>assets[index])
  document.open()
  document.write(html)
  document.close()
},{once:true})
