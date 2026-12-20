import {abilityTemplate} from './abilityTemplate.ts'
export const template=`
<div class="head"><div><small><a id="editorHome" href="../../index.html">‹ Меню</a>　0.13.44</small><h1>Редактор карт</h1></div>
<div class="tools"><button id="importEdits">Импорт</button><input type="file" id="jsonFile" accept=".json" hidden>
<button id="exportEdits">Экспорт JSON</button></div></div>
<div class="workspace">
<section class="library"><div class="line catalogTitle"><h2>Каталог</h2><span id="catalogCount"></span>
<div class="modes"><button id="listView" aria-pressed="true">Список</button><button id="gridView" aria-pressed="false">Карты</button></div></div>
<div class="actions"><button id="newCard">＋ Создать</button><button id="duplicate">Дублировать</button></div>
<div class="catalogBar"><input type="search" id="searchCard" aria-label="Поиск по названию, ID, фракции, архетипу, школе и редкости" placeholder="Название, ID, фракция…">
<select id="groupCard" aria-label="Фильтр карт"><option value="all">Выпуск и мои</option><option value="release">Первый выпуск</option><option value="creature">Существа</option><option value="spell">Заклинания</option><option value="weapon">Оружие</option><option value="custom">Мои карты</option><option value="changed">Изменённые</option></select>
<button id="openFilters">Фильтры</button><button id="clearCatalog" title="Сбросить поиск и фильтры">Сбросить</button></div>
<div id="entries"></div><div id="cardGrid" aria-label="Карты каталога"></div></section>
<section class="stage"><div id="stageHead"><div id="category"></div>
<div class="modes"><button id="cardMode">Карта</button><button id="fieldMode">На поле</button></div></div><div id="artboard"></div><div id="cropBox">
<div class="line"><button id="identity" title="Скопировать ID карты"></button><button id="resetCrop">Сбросить кадр</button></div>
<label>Масштаб<input id="zoom" type="range" min="100" max="220"><span id="zoomValue"></span></label>
<label>Сдвиг X<input id="panX" type="range" min="-100" max="100"><span id="panXValue"></span></label>
<label>Сдвиг Y<input id="panY" type="range" min="-100" max="100"><span id="panYValue"></span></label>
</div></section>
<section class="properties"><div id="editTabs"><button id="baseTab">Карта</button><button id="abilityTab" aria-haspopup="dialog">Способности</button><button id="fxTab">Эффекты</button></div>
<div id="baseFields"><div class="line"><h2>Свойства</h2><button id="restoreCard">Сбросить</button></div>
<label>Название<input id="cardName" maxlength="48" required></label>
<div class="stats"><label>Мана<input id="costCard" type="number" min="0" max="10" required></label>
<label>Атака<input id="attackCard" type="number" min="0" max="99" required></label>
<label>Здоровье<input id="healthCard" type="number" min="1" max="99" required></label></div>
<div id="creatureProperties">
<label>Тип этого существа<select id="tribe"></select></label>
<div class="stats"><label>Начальная броня<input id="armor" type="number" min="0" max="99" required></label>
<label>Урон от заклинаний<input id="spellPower" type="number" min="0" max="99" required></label></div></div>
<div id="materialRow"><label>Материал<select id="bodyMaterial"></select></label>
<button id="listenMaterial" title="Звук попадания без брони и щита">▶ Слушать</button></div>
<div class="identityFields"><label>Фракция<select id="faction"></select></label><label>Архетип<select id="archetype"></select></label><label>Школа магии<select id="school"></select></label></div>
<label>Редкость<select id="rarity"></select></label>
<div id="portraitRow"><button id="openArt">✦　Библиотека арта</button>
<div id="artCount"></div>
<div class="line"><span id="currentArt"></span><button id="freeArt">Освободить</button></div></div>
<h3>Оформление</h3><div class="line"><div id="tints"><button id="autoTint" title="По фракции"><i id="classTint"></i>Авто</button></div><label class="check"><input id="goldCard" type="checkbox">Золото</label></div>
</div>
<div id="fxFields" hidden><h2>Анимации и звуки</h2>
<p id="summonNotice">При розыгрыше секрета исчезает рубашка карты. Одинаковая анимация сохраняет тайну.</p>
<div id="summonControls">
<label>Событие<select id="fxEvent"></select></label>
<label>Настройки<select id="fxScope"><option value="card">Эта карта</option><option value="all">По умолчанию</option></select></label>
<small id="fxScopeNote"></small>
<small id="fxExplanation"></small>
<label id="deckRow" hidden>Полёт<select id="deckMode"></select></label>
<label id="burnRow" hidden>Полный ряд<input id="previewBurn" type="checkbox"></label>
<label id="exitRow">Уход карты<select id="cardExit"></select></label>
<button type="button" id="extraFx">Дополнительная цепочка розыгрыша</button>
<div id="playFields" hidden></div>
<label>Анимация<select id="summonVisual"></select></label>
<label>Звук<select id="summonSound"></select></label>
<div id="fxTiming"></div>
<button id="fxReset">Вернуть общие</button>
<small id="fxHint"></small>
<canvas width="640" height="480" id="summonPreview" aria-label="Предпросмотр эффекта"></canvas>
<button id="replaySummon"></button></div></div>
<div id="rules"></div><button id="deleteCard" hidden>Удалить карту</button>
</section></div>
<div class="bottom"><span id="feedback" role="status"></span><button id="tryCard">Проверить в бою</button></div>
${abilityTemplate}
<dialog id="catalogFilters" aria-label="Фильтры каталога">
<div class="line"><h2>Фильтры каталога</h2><button id="cancelFilters" aria-label="Отменить изменения фильтров">×</button></div>
<div class="facets">
<label>Фракция<select id="filter-faction"></select></label>
<label>Архетип<select id="filter-archetype"></select></label>
<label>Школа магии<select id="filter-school"></select></label>
<label>Редкость<select id="filter-rarity"></select></label>
<label>Мана<select id="filter-mana"></select></label>
<label>Способность<select id="filter-ability"></select></label>
<label>Тип существа<select id="filter-tribe"></select></label>
<label>Сортировка<select id="filter-sort"></select></label></div>
<div class="line"><button id="resetFilters">Сбросить всё</button><button id="applyFilters">Показать</button></div></dialog>
<dialog id="gallery" aria-label="Библиотека арта">
<div class="line"><h2>Библиотека арта</h2><button autofocus id="closeArt" aria-label="Закрыть библиотеку">×</button></div>
<div class="filters">
<input id="artSearch" type="search" placeholder="Название или ID" aria-label="Поиск арта">
<select id="artGroup" aria-label="Фракция арта"><option value="">Все фракции</option></select>
<select id="artKind" aria-label="Тип арта"><option value="">Все типы</option><option value="minion">Существа</option><option value="spell">Заклинания</option><option value="weapon">Оружие</option><option value="hero">Герои</option><option value="power">Силы героев</option><option value="token">Токены</option></select>
<select id="artStatus" aria-label="Доступность"><option value="free">Свободные</option><option value="used">Занятые</option><option value="all">Все работы</option></select>
</div>
<div class="artLayout"><div id="galleryGrid"></div>
<div id="detail"><div id="artLarge"></div><div id="artInfo"><h2 id="artTitle"></h2><div id="artMeta"></div><div id="artOwner"></div></div>
<button id="assignArt">Назначить</button></div></div>
<div class="line"><button id="prevArt">← Назад</button><span id="artPages"></span><button id="nextArt">Далее →</button></div>
</dialog>
<dialog id="creation" aria-label="Новая карта"><div id="newForm">
<h2>Новая карта</h2>
<label>Название<input id="newName" maxlength="48"></label>
<label>Тип<select id="newKind"><option value="creature">Существо</option><option value="spell">Заклинание</option><option value="weapon">Оружие</option></select></label>
<label>С чего начать<select id="newEffect"></select></label>
<div class="line"><button type="button" id="cancelCreate">Отмена</button><button type="button" id="confirmCreate">Создать</button></div>
<button type="button" id="openRelease">Выбрать из первого выпуска · 94</button>
</div></dialog>
<dialog id="release" aria-label="Первый выпуск">
<div class="line"><h2>Первый выпуск</h2><span id="releaseCount"></span><button id="closeRelease" aria-label="Закрыть">×</button></div>
<div class="releaseTools"><input id="releaseSearch" type="search" aria-label="Поиск по выпуску" placeholder="Название, код, эффект…">
<select id="releaseGroup" aria-label="Фракция выпуска"><option value="">Все фракции</option></select>
<label class="check"><input type="checkbox" id="releaseReady">Можно создать</label></div>
<div id="releaseList"></div></dialog>`
