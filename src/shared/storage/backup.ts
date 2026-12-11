const encode=(bytes:Uint8Array)=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
function decode(s:string){
  if(typeof s!=='string'||!/^[a-f0-9]+$/.test(s)||s.length%2)throw Error()
  const out=new Uint8Array(s.length/2)
  for(let i=0;i<out.length;i++)out[i]=parseInt(s.slice(i*2,i*2+2),16)
  return out
}
async function key(password:string,salt:Uint8Array<ArrayBuffer>){
  const raw=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey'])
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},raw,
    {name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
export async function pack(data:unknown,password:string){
  const json=JSON.stringify(data)
  if(!password)return json
  const salt=crypto.getRandomValues(new Uint8Array(16))
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(password,salt),new TextEncoder().encode(json))
  return JSON.stringify({encrypted:1,salt:encode(salt),iv:encode(iv),body:encode(new Uint8Array(bytes))})
}
export async function unpack(json:string,password:string):Promise<unknown>{
  const file=JSON.parse(json)
  if(file.encrypted!==1)return file
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(file.iv)},await key(password,decode(file.salt)),decode(file.body))
  return JSON.parse(new TextDecoder().decode(raw))
}
