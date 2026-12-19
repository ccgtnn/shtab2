# VoidBreakers II
Работай из card-game/. Используй npm run ctx и открывай только нужные файлы и разделы docs/.
Не импортируй код Штаба. Разделяй правила, анимации, отрисовку и ввод.
Одна шкала времени, без таймеров в правилах боя. Геометрию и шкалу проверяй без DOM.
Node 24. Для тестов npm run test:compact, перед публикацией npm run verify.
При общих изменениях Pages или сервис-воркера проверяй также корневой npm run verify.
Визуальные изменения проверь на ПК горизонтально и телефоне вертикально (1–6 в линию, 7 шахматно).

Проверочные версии публикуй на GitHub Pages из отдельной ветки preview/v* без слияния в main.
После пуша проверь VoidBreakers preview, затем Check and deploy и SHA в /shtab2/card-game/preview/revision.txt.
Давай ссылку https://ccgtnn.github.io/shtab2/card-game/preview/ для проверки игры.
