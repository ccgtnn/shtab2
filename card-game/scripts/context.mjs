import {readdirSync} from 'node:fs'
for(const dir of ['src','tests','sandbox']){
 for(const f of readdirSync(dir,{recursive:true}))if(f.includes('.'))console.log(dir+'/'+f)
}
