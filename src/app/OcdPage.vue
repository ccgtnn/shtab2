<script setup lang="ts">
import {ref} from 'vue'
import {onBeforeRouteLeave} from 'vue-router'
const editor=ref<InstanceType<typeof OcdEditor>>()
onBeforeRouteLeave(to=>to.name!=='settings'||!editor.value?.dirty||confirm('Выйти без сохранения оценки?'))
import { selected, title, today } from './calendar'
import UiIcon from '../shared/ui/UiIcon.vue'
import BodyTabs from './BodyTabs.vue'
import OcdEditor from './OcdEditor.vue'
import OcdMap from './OcdMap.vue'
const history=ref(false)
</script>
<template>
  <header class="ocd-page body-header"><b>{{title}}<button aria-label="Настройки" @click="$router.push('/settings')"><UiIcon name="settings"/></button></b><BodyTabs/></header>
  <button v-if="selected>today" @click="selected=today">Будущий день · Вернуться к сегодняшнему</button>
  <template v-else>
    <div class="line"><h2>Отметка за день</h2><button class="green" aria-label="История ОКР" @click="history=true"><UiIcon name="activity"/></button></div>
    <OcdEditor ref="editor"/>
    <OcdMap v-if="history" @close="history=false"/>
  </template>
</template>
<style scoped>
header b{display:flex;align-items:center;height:44px;color:var(--mint);font-size:15px;justify-content:space-between}
header button{padding:0;background:var(--panel)}
.line{min-height:44px}
h2{font-size:18px;line-height:22px}
</style>
