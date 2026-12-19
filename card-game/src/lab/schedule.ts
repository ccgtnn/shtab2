import {releaseDecks} from '../release/duelDecks.ts'
const presetCount=releaseDecks([]).length
export function pairing(i:number,seed:number,a=-1,b=-1,size=presetCount){
  const k=seed+Math.floor(i/2)
  if(size===1)return {seat:i%2,seed:k,first:0,second:0}
  const first=a<0?(b<0?k%size:(b+1+k%(size-1))%size):a
  const second=b<0?(first+1+Math.floor(k/size)%(size-1))%size:b
  return {seat:i%2,seed:k,first,second}
}
