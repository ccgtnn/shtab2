import {readEdits,type Edits} from '../domain/edits.ts'
import type {CardId} from '../domain/catalog.ts'

const oldKey='voidbreakers.card-editor.v1'
const previous='voidbreakers.card-editor.v2'
export const key='voidbreakers.card-editor.release1'
export const encode=(cards:Edits,pretty=false)=>JSON.stringify({version:2,cards},null,pretty?2:0)
export function loadEdits():Edits{
  let raw
  try{raw=localStorage.getItem(key)??localStorage.getItem(previous)??localStorage.getItem(oldKey)}catch{return {}}
  if(!raw)return {}
  try{return readEdits(raw)}catch(error){
    // Preserve the original before recovering older, conflicting local assignments.
    try{localStorage.setItem(key+'.backup',raw)}catch{}
    console.warn(error)
    return {}
  }
}
export const suite=document.documentElement.hasAttribute('data-suite')
const offline=suite||location.protocol==='file:'
function sibling(name:'Lab'|'Editor'){
  if(suite)return '?screen='+name.toLowerCase()
  const suffix=location.pathname.match(/(_V[0-9a-z]+)\.html$/i)?.[1]
  return suffix?name+suffix+'.html':name.toLowerCase()+'.html'
}
export function editorUrl(){
  return offline?sibling('Editor'):import.meta.env.BASE_URL+'sandbox/editor/'
}
export function trialUrl(id:CardId,edits:Edits){
  const url=new URL(offline?sibling('Lab'):import.meta.env.BASE_URL+'arena/lab.html',location.href)
  url.searchParams.set('test',id)
  let snapshot=offline
  try{snapshot ||= encode(loadEdits())!==encode(edits)}catch{snapshot=true}
  // File URLs may not share storage. Keep overrides local, outside the HTTP request.
  if(snapshot)url.hash=new URLSearchParams({cards:encode(edits)}).toString()
  return url.href
}
export function trialEdits(){
  const raw=new URLSearchParams(location.hash.slice(1)).get('cards')
  return raw===null?loadEdits():readEdits(raw)
}
