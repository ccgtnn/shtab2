export function copySettings(value:unknown,output:HTMLElement,fallback=document.querySelector('textarea')!){
  fallback.value=JSON.stringify(value,null,2)
  const manual=()=>{
    fallback.hidden=false
    fallback.select()
    output.textContent='Скопируйте выделенный JSON'
  }
  if(!navigator.clipboard)return manual()
  navigator.clipboard.writeText(fallback.value).then(()=>output.textContent='JSON скопирован',manual)
}
