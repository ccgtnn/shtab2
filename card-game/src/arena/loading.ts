// Network/UI only. No timers enter the match or simulation clock.
export async function bounded<T>(work:Promise<T>,ms:number,label:string){
  let timeout:ReturnType<typeof setTimeout>|undefined
  try{
    return await Promise.race([work,new Promise<never>((_,reject)=>{
      timeout=setTimeout(()=>reject(new Error(label)),ms)
    })])
  }finally{clearTimeout(timeout)}
}
