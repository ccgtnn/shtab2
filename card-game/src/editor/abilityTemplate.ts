const number=(id:string,title:string,min=1,max=99)=>
  `<label class="amount"><span>${title}</span><input id="${id}" type="number" required min="${min}" max="${max}"></label>`
export const abilityTemplate=`
<div id="abilityFields" hidden>
  <div id="recipeFields" hidden></div>
  <div id="spellFields">
    <label>Эффект<select id="spell"></select></label>
    ${number('damage','Базовый урон')}
  </div>
  <div id="unitFields">
    <label>Тип существа<select id="tribe"></select></label>
    <div id="keywords"></div>
    ${number('armor','Броня',0)}${number('spellPower','Урон от заклинаний',0)}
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
    <label>Аура<select id="aura"></select></label>
    ${number('auraValue','Сила')}${number('auraHealth','Здоровье')}
  </div>
  <button id="restoreRules">Вернуть исходные способности</button>
</div>`
