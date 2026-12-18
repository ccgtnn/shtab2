export function controls(panel:HTMLElement,refresh:()=>void,save:()=>void){
  function row(label:string,field:HTMLElement){
    const line=document.createElement('label')
    line.append(label,field)
    panel.append(line)
    return line
  }
  function title(text:string){
    const h=document.createElement('h3')
    h.textContent=text
    panel.append(h)
  }
  function pick(label:string,items:Record<string,string>,value:string,set:(value:string)=>void){
    const field=document.createElement('select')
    for(const [key,name] of Object.entries(items))field.add(new Option(name,key))
    field.value=value
    field.disabled=field.length===1
    field.onchange=()=>{set(field.value);refresh()}
    row(label,field)
  }
  function button(label:string,action:()=>void){
    const b=document.createElement('button')
    b.type='button'
    b.textContent=label
    b.onclick=()=>{action();refresh()}
    panel.append(b)
  }
  function number(label:string,value:number,set:(n:number)=>void){
    const field=document.createElement('input')
    field.type='number'
    field.min='1'
    field.max='99'
    field.required=true
    field.value=String(value)
    field.oninput=()=>{
      if(field.validity.valid)set(field.valueAsNumber)
      if(!panel.querySelector(':invalid'))save()
    }
    row(label,field).className='amount'
  }
  return {title,pick,button,number}
}
export type Controls=ReturnType<typeof controls>
