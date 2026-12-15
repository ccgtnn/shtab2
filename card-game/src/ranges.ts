export function ranges<K extends string>(sliders:HTMLElement,
  fields:readonly (readonly [K,string,number,number,number,string])[],
  current:()=>Record<K,number>,show:(name:K)=>boolean=()=>true){
  return fields.map(([name,title,min,max,step,unit])=>{
    const label=document.createElement('label')
    const input=document.createElement('input')
    const value=document.createElement('span')
    Object.assign(input,{type:'range',min,max,step})
    input.setAttribute('aria-label',title)
    label.append(title,input,value)
    sliders.append(label)
    function update(){
      label.hidden=!show(name)
      input.value=String(current()[name])
      value.textContent=input.value.replace('.',',')+unit
    }
    input.oninput=()=>{
      current()[name]=input.valueAsNumber
      update()
    }
    return update
  })
}
