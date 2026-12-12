<script setup lang="ts">
import {busy,failed} from './history'
defineOptions({inheritAttrs:false})
function reload(){location.reload()}
</script>
<template>
  <section role="alert">
    <b>Не удалось загрузить раздел</b>
    <p>Проверьте сеть. При перезагрузке несохранённый ввод будет потерян.</p>
    <button :disabled="busy||failed" @click="reload">Перезагрузить приложение</button>
  </section>
</template>
