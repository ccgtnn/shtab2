const number=(id:string,title:string,min=1,max=99)=>
  `<label class="amount"><span>${title}</span><input id="${id}" type="number" required min="${min}" max="${max}"></label>`
export const abilityTemplate=`
<dialog id="abilityDialog" aria-labelledby="abilityHeading">
<header><div><small id="abilityName"></small><h2 id="abilityHeading">Способности</h2></div>
<section class="editHistory" aria-label="История черновика">
<button type="button" id="undoEdit" aria-label="Отменить правку" title="Отменить правку (Ctrl+Z)" disabled>↶</button>
<button type="button" id="redoEdit" aria-label="Вернуть правку" title="Вернуть правку (Ctrl+Shift+Z)" disabled>↷</button>
</section>
<button id="closeAbility" aria-label="Закрыть без сохранения">×</button></header>
<div class="abilityBody">
<div id="abilityFields">
  <div id="recipeFields" hidden></div>
  <div id="spellFields">
    <label>Эффект<select id="spell"></select></label>
    ${number('damage','Базовый урон')}
  </div>
  <div id="unitFields">
    <details id="traits"><summary>Ключевые слова</summary><div id="keywords"></div></details>
    <details open><summary>При выходе и гибели</summary><div>
    <div id="crySection">
      <label>Боевой клич<select id="cry"></select></label>
      ${number('cryValue','Сила')}
    </div>
    <label>Предсмертный хрип<select id="rattle"></select></label>
    ${number('rattleValue','Урон')}
    <div id="tokenFields">
      <label>Токен<select id="token"></select></label>
      ${number('count','Количество',1,7)}
    </div>
    </div></details>
    <label>Аура<select id="aura"></select></label>
    <label>На кого действует<select id="auraTarget"></select></label>
    ${number('auraValue','Сила')}${number('auraHealth','Здоровье')}
  </div>
  <button id="restoreRules">Вернуть исходные способности</button>
</div>
<aside><div id="abilityFace"></div><output id="abilitySummary" aria-label="Текст способности"></output></aside>
</div>
<footer class="abilityBar"><span id="abilityStatus" role="status"></span>
<button id="cancelAbility">Отмена</button><button id="applyAbility">Применить</button></footer>
</dialog>`
