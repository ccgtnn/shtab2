<script setup lang="ts">
import {ref} from 'vue'
import {id,result,type DraftRow,type Exercise} from './strength-view'

const row=defineModel<DraftRow>({required:true})
const props=defineProps<{previous?:Exercise,first:boolean}>()
defineEmits<{remove:[],up:[]}>()
const editing=ref(false)
const sliding=ref(false)
function adjust(i:number,n:number){
  const set=row.value.sets[i]!
  set.reps=Math.max(1,Math.min(999,(Number(set.reps)||0)+n))
}
function append(){
  const sets=row.value.sets
  sets.push({id:id(),reps:sets.at(-1)?.reps||props.previous?.sets[0]?.reps||8})
}
function up(i:number){
  const sets=row.value.sets
  const item=sets.splice(i,1)[0]!
  sets.splice(i-1,0,item)
}
</script>
<template>
  <section>
    <div class="line">
      <b>{{row.name}}</b>
      <button :aria-label="'Правка · '+row.name" :aria-pressed="editing" @click="editing=!editing">{{editing?'Готово':'•••'}}</button>
    </div>
    <div v-if="editing" class="options">
      <label>Название<input v-model="row.name"></label>
      <div class="actions">
        <button v-if="!first" @click="$emit('up')">Выше</button>
        <button class="danger" @click="$emit('remove')">Убрать упражнение</button>
      </div>
    </div>
    <p v-if="previous">В прошлый раз · {{result(previous)}}</p>
    <label v-if="row.weight!==null" class="weight">Рабочий вес, кг
      <input v-model="row.weight" inputmode="decimal" placeholder="0,00" @focus="($event.target as HTMLInputElement).select()">
    </label>
    <p v-else>Без веса</p>
    <template v-if="row.weight!==null">
      <button class="slider-toggle" :aria-expanded="sliding" @click="sliding=!sliding">{{sliding?'Скрыть ползунок':'Настроить вес'}}</button>
      <input v-if="sliding" class="slider" aria-label="Вес на штанге, кг" type="range" min="0.5" step="0.5"
        :max="Math.max(200,Math.ceil(Number(row.weight.replace(',','.'))||0))"
        :value="Number(row.weight.replace(',','.'))||0.5"
        @input="row.weight=($event.target as HTMLInputElement).value.replace('.',',')">
    </template>
    <div class="sets" v-if="row.sets.length">
      <div v-for="(set,i) in row.sets" :key="set.id">
        <p>Подход {{i+1}}</p>
        <div class="step">
          <button :aria-label="'Уменьшить · '+(i+1)" @click="adjust(i,-1)">−</button>
          <input v-model="set.reps" inputmode="numeric" :aria-label="'Повторы · '+(i+1)" @focus="($event.target as HTMLInputElement).select()">
          <button :aria-label="'Увеличить · '+(i+1)" @click="adjust(i,1)">+</button>
        </div>
        <div class="actions" v-if="editing">
          <button v-if="i" :aria-label="'Выше · '+(i+1)" @click="up(i)">↑</button>
          <button class="danger" :aria-label="'Убрать подход '+(i+1)" @click="row.sets.splice(i,1)">Убрать</button>
        </div>
      </div>
    </div>
    <button class="green add" :disabled="row.sets.length>=50" @click="append">+ Подход</button>
  </section>
</template>
<style scoped>
section{padding:13px 15px;min-width:0}
b{font-size:16px;min-width:0}
button:not(.green){background:#202532;color:inherit}
button.danger:not(.green){color:#ff97af}
input{display:block;width:100%;border:0;background:#19312e;color:var(--mint);border-radius:11px;text-align:center;font:650 16px system-ui;height:44px;min-width:0;scroll-margin-block:90px}
.weight{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:8px 0;font-size:13px}
.weight input{width:96px}
.options input{text-align:left;padding:8px;margin:6px 0}
.sets{display:grid;grid-template-columns:repeat(auto-fit,minmax(143px,1fr));gap:8px 10px;margin:10px 0}
.step{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;gap:4px}
.step button{font-size:18px;padding:0}
.actions{gap:4px;margin-top:5px}
.actions button{font-size:12px}
p{font-size:12px}
.add{width:100%}
button.slider-toggle{background:none;color:var(--mint);font-size:12px;padding:0;min-height:32px;margin-bottom:6px}
.slider{accent-color:var(--mint)}
</style>
