<script setup lang="ts">
import {useRouter} from 'vue-router'
const props=defineProps<{fallback:string}>()
const router=useRouter()
function back(){
  if(window.history.state?.back)router.back()
  else void router.replace(props.fallback)
}
</script>
<template>
  <div class="line">
    <button class="settings-back" @click="back">‹  <slot/></button>
    <slot name="mode"/>
  </div>
</template>
<style scoped>
.line{min-height:44px}
button{width:135px;background:#202532;color:#c6b8ff;font:600 13px/16px Inter}
</style>
