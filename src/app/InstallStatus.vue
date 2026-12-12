<script setup lang="ts">
import {local,saving,failed as saveFailed} from './history'
import { computed, onMounted, onUnmounted, ref, shallowRef } from 'vue'

const props=defineProps<{active:boolean}>()
interface InstallEvent extends Event {
  prompt(): Promise<unknown>
}
const installer = shallowRef<InstallEvent>()
const update = shallowRef<ServiceWorker>()
const ready = ref(false)
const online = ref(navigator.onLine)
const failed = ref(false)
const refreshing = ref(false)
const standalone = matchMedia('(display-mode: standalone)').matches
let registration:ServiceWorkerRegistration|undefined
function canInstall(event:Event) {
  event.preventDefault()
  installer.value=event as InstallEvent
}
function installed(){installer.value=undefined}
async function install(){
  const prompt=installer.value
  installed()
  await prompt?.prompt()
}
function observeUpdate(){
  if (registration?.waiting && navigator.serviceWorker.controller)
    update.value=registration.waiting
}
function found(){
  const worker=registration?.installing
  worker?.addEventListener('statechange',()=>{
    if(worker.state==='installed') observeUpdate()
    if(worker.state==='redundant' && !registration?.active) failed.value=true
  })
}
function apply(){
  if(refreshing.value || !update.value || saving.value || saveFailed.value || document.querySelector('dialog[open]')) return
  refreshing.value=true
  update.value.postMessage('activate-release')
}
function activated(){
  update.value=undefined
  if(props.active && refreshing.value && !saving.value && !saveFailed.value && !document.querySelector('dialog[open]')) location.reload()
  refreshing.value=false
}
const result=ref('')
async function manualCheck(){
  if(!registration)return
  result.value='Проверка…'
  try{
    await registration.update()
    observeUpdate()
    result.value=registration.installing?'Загрузка обновления…':update.value?'':'Обновлений не найдено'
  }catch{result.value='Не удалось проверить обновления'}
}
function check(){
  online.value=navigator.onLine
  if(online.value && !document.hidden) registration?.update().catch(()=>{})
}
onMounted(async()=>{
  if(!import.meta.env.PROD) return
  window.addEventListener('beforeinstallprompt',canInstall)
  window.addEventListener('appinstalled',installed)
  window.addEventListener('offline',check)
  window.addEventListener('online',check)
  document.addEventListener('visibilitychange',check)
  if(!('serviceWorker' in navigator)){failed.value=true;return}
  navigator.serviceWorker.addEventListener('controllerchange',activated)
  const base=import.meta.env.BASE_URL
  try {
    registration=await navigator.serviceWorker.register(base+'sw.js',{scope:base,updateViaCache:'none'})
    registration.addEventListener('updatefound',found)
    found()
    observeUpdate()
    await navigator.serviceWorker.ready
    ready.value=true
  } catch {failed.value=true}
})
onUnmounted(()=>{
  window.removeEventListener('beforeinstallprompt',canInstall)
  window.removeEventListener('appinstalled',installed)
  window.removeEventListener('offline',check)
  window.removeEventListener('online',check)
  document.removeEventListener('visibilitychange',check)
  navigator.serviceWorker?.removeEventListener('controllerchange',activated)
  registration?.removeEventListener('updatefound',found)
})
const connection=computed(()=>failed.value ? 'Офлайн-запуск недоступен' : !online.value ? 'Без сети' : ready.value ? 'Доступно офлайн' : 'Подготовка офлайн-запуска…')
defineExpose({connection})
</script>
<template>
  <section v-if="active">
    <h2>Установка и обновление</h2>
    <p>{{standalone?'Приложение установлено':installer?'Доступна установка':'Установка через меню браузера, если поддерживается'}}</p>
    <p role="status">{{connection}}</p>
    <p>{{online?'В сети':'Нет подключения'}} · {{ready?'Офлайн-запуск готов':'Офлайн-запуск не подтверждён'}}</p>
    <button v-if="ready && !update" :disabled="!online" @click="manualCheck">Проверить обновления</button>
    <p v-if="result && !update">{{result}}</p>
  <aside v-if="update"  class="card">
    <b>Новая версия готова</b>
    <p v-if="!local">При обновлении демоданные сбросятся. Можно продолжить и обновить позже.</p>
    <button :disabled="refreshing || saving || saveFailed" @click="apply">Обновить сейчас</button>
  </aside>
  <aside v-if="!standalone && installer && ready">
    <button @click="install">Установить «Штаб 2»</button>
  </aside>
  </section>
  <p v-else-if="failed" role="alert">{{connection}}</p>
</template>
<style scoped>
aside{margin-bottom:12px}
b{color:white;font-size:15px}
p{margin:8px 0 14px}
button{width:100%}
[role=status]{color:var(--mint)}
</style>
