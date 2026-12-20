import { globSync, readFileSync } from 'node:fs'
import { posix as path } from 'node:path'

// Назначение, вход, разделы docs/, файлы модуля (маски относительно card-game).
const modules = {
  boosters: ['Песочница бустеров','boosters/main','profile','sandbox/boosters/index.html src/boosters/* src/shared/cardBack.ts src/workshop/cardArt.ts','tests/boosters.test.mjs'],
  profile: ['Профиль игрока и статистика PvE','profile/menu','profile','index.html src/profile/* src/arena/{main,duelUi}.ts','tests/profile.test.mjs'],
  'hounds-weapons': ['Гончие · оружие и атака героя','arena/equipment','acceptance',
    'src/{arena/{equipment,strikeResolution,battleSession,groupStats},domain/effects/{equipment,weapons}}.ts',
    'tests/{hounds-weapons,weapons,equipment,strike-resolution}.test.mjs'],
  'hounds-wounds': ['Гончие · ранение и выбор цели','arena/battlecry','acceptance',
    'content/release1/{cards,recipes}.json src/{arena/{battlecry,targets,targeting,recipe,area},domain/effects/{filters,runtime,plan}}.ts',
    'tests/{hounds-wounds,target-conditions,battle-cries}.test.mjs'],
  lab: ['Лаборатория ИИ','lab/main','ai-lab','lab/* src/lab/* src/ai/*'],
  'faction-art': ['Иллюстрации и предпросмотр фракций', 'collection/upcoming', 'sections',
    'collection/index.html src/collection/* src/domain/{factions,gallery,upcoming,legacyIdentity}.ts src/editor/{artPicker,template}.ts src/release/cardPool.ts',
    'tests/gallery.test.mjs'],
  collection: ['Коллекция', 'collection/main', 'sections', 'collection/* src/collection/* src/shared/* src/profile/{model,store,local,inventory}.ts src/release/{cardPool,duelDecks}.ts src/workshop/card*.ts'],
  decks: ['Конструктор колод', 'decks/main', 'sections', 'decks/* src/decks/* src/shared/* src/domain/deckBuilder.ts src/release/*.ts'],
  battle: ['Боевая арена', 'arena/main', 'battle-architecture arena standalone', 'src/arena/** arena/*'],
  'battle-start': ['Загрузка и выбор колод', 'arena/main', 'startup', 'src/arena/{main,lobby,modelPicker,deckPicker,portraits,assets,loading,artLoader,duelArt}.ts src/workshop/cardArt.ts arena/index.html'],
  'battle-perf': ['Производительность боя', 'arena/view', 'battle-perf', 'src/arena/{view,combat,assets,heroLayers,storm,lightning}.ts src/animation/tempest.ts src/scene/creature/{cache,render}.ts'],
  'battle-quests': ['Задания героев и знаки на портрете', 'arena/questPanel', 'effects',
    'arena/lab.html src/{domain/quests,domain/markerLimits,domain/effects/events,arena/questPanel,arena/reactions,arena/match,arena/battleSession,arena/heroLayers,arena/assets,arena/combat,arena/secrets,heroes/settings,heroes/markers,heroes/render,heroes/cards}.ts',
    'tests/{battle-quests,heroes,hero-layers,hero-power,secrets,battle-layout}.test.mjs'],
  'battle-hero-change': ['Замена героя и профиль мастерской', 'arena/heroChangePanel', 'effects',
    'arena/lab.html src/{animation/heroChange,animation/heroChanges,heroes/changeControls,heroes/render,heroes/settings,scene/heroChange,arena/heroChangePanel,arena/heroTransition,arena/heroLayers,arena/portraits,arena/assets,arena/view,arena/combat,arena/duelEffects,arena/lab,workshop/appearance}.ts',
    'tests/{battle-hero-change,heroChange,hero-layers,hero-hud,hero-power,heroes}.test.mjs'],
  'battle-session': ['Пауза, выход и новая партия', 'arena/main', 'startup', 'src/arena/{main,view,pve,duelEffects,duelPlayback,impactAudio}.ts src/{actionSound,armorAudio,heroes/matchSound,heroes/timeline,frost/audio}.ts'],
  'battle-placement': ['Размещение и реакция на урон', 'editor/creatureFx', 'effects',
    'src/domain/{creatureFx,traitFx,actionFx,fxSettings,edits}.ts src/editor/{creatureFx,effects,fxPreferences,soundFields}.ts src/workshop/{appearance,fxDefaults}.ts src/animation/{abilityCue,creatureImpact}.ts src/scene/{creature/traitAction,creature/placement,creature/render,reaction}.ts src/arena/{battlecry,combat,impactAudio}.ts src/actionSound.ts',
    'tests/{creature-fx,creature-placement,card-combat,action-fx,reaction,armorAudio}.test.mjs'],
  'battle-states-fx': ['Цепи, корка, руны и маскировка', 'scene/creature/stateAction', 'effects',
    'src/domain/{actionFx,traitFx}.ts src/editor/{actionFields,actionPreview}.ts src/workshop/appearance.ts src/creatures/rarityEffects.ts src/arena/assets.ts src/scene/{actionFx,creature/traitAction,creature/stateAction,creature/silence,creature/veil,states/freeze,states/barrier}.ts',
    'tests/{action-states,action-fx,battle-silence,creature-rarity-effects,frost-group}.test.mjs'],
  'battle-shield': ['Божественный щит', 'scene/creature/sphere', 'effects',
    'src/domain/{actionFx,traitFx}.ts src/editor/{actionFields,actionPreview}.ts src/workshop/appearance.ts src/scene/{actionFx,creature/traitAction,creature/stateAction,creature/sphere,states/divine,states/model}.ts src/{arena/view,arena/assets,actionSound,armorAudio,animation/actionTiming}.ts',
    'tests/{action-shield,action-fx,battle-protection,armorAudio}.test.mjs'],
  'battle-blood': ['Капля крови и предсмертный хрип', 'scene/creature/blood', 'effects',
    'src/domain/{actionFx,traitFx}.ts src/editor/{actionFields,actionPreview}.ts src/workshop/appearance.ts src/scene/{actionFx,creature/blood,creature/flow,creature/rattle,creature/traitAction,states/model,states/bleed}.ts src/arena/aftermath.ts',
    'tests/{action-fx,action-blood,battle-aftermath,creature-rattle,creature-states}.test.mjs'],
  'battle-life': ['Похищение жизни и перерождение', 'scene/creature/lifeFlow', 'effects',
    'src/arena/{lifesteal,healPaint,aftermath,strikeResolution,view}.ts src/domain/{actionFx,traitFx}.ts src/editor/{actionFields,actionPreview}.ts src/scene/{actionFx,rebirthFire,creature/rebirth,creature/traitAction,creature/lifeFlow,creature/marks}.ts src/animation/lifeTiming.ts',
    'tests/{action-fx,action-life,battle-lifesteal,battle-aftermath,creature-rebirth,creature-marks}.test.mjs'],
  'battle-venom': ['Ауры, знак и срабатывание яда', 'scene/creature/traitAction', 'effects',
    'src/arena/{auraPaint,combat,view}.ts src/domain/{actionFx,traitFx}.ts src/editor/{actionFields,actionPreview}.ts src/workshop/appearance.ts src/scene/{actionFx,creature/aura,creature/traitAction,creature/poison,creature/marks}.ts src/animation/poison.ts',
    'tests/{action-fx,action-venom,battle-auras,battle-poison,creature-aura,creature-poison,battle-inspect}.test.mjs'],
  'battle-traits': ['Провокация и неистовство ветра', 'scene/creature/traitAction', 'effects',
    'src/arena/{assets,combat,view,wind}.ts src/domain/{actionFx,traitFx}.ts src/editor/{actionFields,actionPreview,cropping}.ts src/workshop/appearance.ts src/scene/{actionFx,creature/guard,creature/traitAction,creature/wind}.ts src/animation/wind.ts src/creatures/rarityEffects.ts',
    'tests/{action-fx,action-traits,battle-wind,creature-wind,creature-sections}.test.mjs'],
  'battle-cloak': ['Маскировка', 'scene/creature/veil', 'effects',
    'src/arena/{assets,combat,view}.ts src/domain/{actionFx,creatureStates}.ts src/editor/{actionFields,actionPreview}.ts src/scene/{actionFx,creature/veil,creature/fog,states/cloak}.ts src/animation/reaction.ts',
    'tests/{action-fx,battle-cloak,creature-cloak,creature-states,reaction}.test.mjs'],
  'battle-protection': ['Защита и раскрытие секрета', 'arena/secrets', 'effects',
    'src/arena/{secrets,battleSession,view}.ts src/domain/actionFx.ts src/editor/{actionFields,actionPreview}.ts src/scene/{actionFx,states/barrier,states/model}.ts src/{actionSound,armorAudio}.ts',
    'tests/{action-fx,battle-protection,secrets,armor-gain,armorAudio,creature-states}.test.mjs'],
  'action-editor': ['Слои и предпросмотр действий','editor/actionFields','effects',
    'src/editor/{actionFields,actionLibrary,actionPreview,iceFields,magicFields,strikeFields,soundFields}.ts src/editor/abilityDialog.css src/{domain/actionFx,workshop/appearance,workshop/fxDefaults,scene/actionFx,animation/actionTiming}.ts',
    'tests/{action-editor,action-fx,action-strike,action-ice,action-magic}.test.mjs'],
  'battle-strike-fx': ['Удары, частицы и материалы', 'editor/strikeFields', 'effects',
    'src/{tuning,strikeSharing,domain/strikeFx,domain/actionFx,animation/presets,animation/material,animation/motion,animation/actionTiming,workshop/strike,workshop/fxDefaults,editor/strikeFields,editor/actionPreview,scene/strikeAction,scene/impactPaint,arena/strike,arena/impactAudio,actionSound,audio}.ts sandbox/index.html',
    'tests/{action-strike,battle-strike,card-combat,action-fx}.test.mjs'],
  'battle-magic-fx': ['Огонь, молнии и микшер', 'editor/magicFields', 'effects',
    'src/{main,magicPanel,magicSharing,actionSound,fireAudio,stormMixer,animation/actionTiming,workshop/magic,domain/magicFx,domain/actionFx,editor/magicFields,editor/actionFields,editor/actionPreview,scene/actionFx,arena/fireball,arena/lightning,arena/view}.ts sandbox/index.html',
    'tests/{action-magic,action-fx,magic,fire,storm}.test.mjs'],
  'battle-ice-fx': ['Профили ледяной магии и звук слоёв', 'editor/iceFields', 'effects',
    'src/{iceProfile,magicPanel,actionSound,frost/audio,animation/actionTiming,workshop/ice,domain/iceFx,domain/actionFx,editor/iceFields,editor/actionFields,editor/actionPreview,scene/actionFx,scene/frost,arena/view}.ts sandbox/index.html',
    'tests/{action-ice,ice-profile,action-fx,frost-group,frost,ice}.test.mjs'],
  'battle-freeze': ['Заморозка и ледяные эффекты', 'arena/frostGroup', 'effects',
    'src/arena/{frostGroup,battlecry,area,combat,view}.ts src/domain/actionFx.ts src/editor/{actionFields,actionPreview}.ts src/scene/{actionFx,frost,states/freeze,states/model}.ts src/animation/{ice,frost}.ts src/actionSound.ts src/frost/audio.ts',
    'tests/{action-fx,frost-group,frost,ice,creature-states,battle-states}.test.mjs'],
  'battle-burn': ['Горение и анимация наложения', 'arena/burning', 'effects',
    'src/arena/{burning,burnPaint,sequence,battlecry}.ts src/domain/actionFx.ts src/editor/{actionFields,actionPreview}.ts src/scene/{actionFx,burnSheet}.ts src/animation/burnVeil.ts src/creatures/burn/heat.ts',
    'tests/{action-fx,burning,burn-veil,battle-cries}.test.mjs'],
  'battle-rows': ['Места, призыв и контроль существ', 'domain/arenaRows', 'battle-architecture',
    'src/domain/arenaRows.ts src/animation/arena.ts src/arena/{battleSession,aftermath,formation}.ts src/ai/simulator.ts',
    'tests/{arena-rows,control,battle-turns,battle-duel,battle-summon,battle-aftermath,battle-void-auras,battle-auras,ai-trades,formation,battle-layout}.test.mjs'],
  'battle-turns': ['Смена хода и сброс партии', 'arena/battleSession', 'battle-architecture',
    'src/arena/{match,battleSession,burning,draw,handEffects,reactions}.ts src/domain/duel.ts src/animation/arena.ts',
    'tests/{battle-turns,battle-duel,control,burning,duel-series,elemental-turn,secrets,creature-turn}.test.mjs'],
  'battle-spells': ['Розыгрыш заклинаний и продолжение эффектов', 'arena/spellResolution', 'battle-architecture effects',
    'src/arena/{match,spellResolution,spells,spellActions,sequence,recipe,area,frostGroup,targets,schoolPrices}.ts',
    'tests/{spell-resolution,spell-sequence,battle-spells,battle-storm,battle-spellpower,battle-recipes,battle-silence,battle-stability,battle-aftermath,frost-group,action-fx,secrets,card-choice,duel-series}.test.mjs'],
  'battle-attack': ['Удар, ответный урон и похищение жизни', 'arena/strikeResolution', 'battle-architecture',
    'src/arena/{match,attacks,strike,strikeResolution,lifesteal,equipment,history,aftermath}.ts src/animation/{arena,lifeTiming}.ts src/domain/lifesteal.ts',
    'tests/{strike-resolution,battle-attack,battle-strike,battle-lifesteal,battle-poison,battle-aftermath,battle-duel,equipment,weapons,duel-series}.test.mjs'],
  'battle-layout': ['Расстановка и перестроение рядов', 'arena/formation', 'battle-architecture',
    'src/arena/{match,formation,layout,options}.ts src/animation/{reflow,arenaSummon,summon,handLayout}.ts',
    'tests/{formation,match-layout,battle-layout,battle-summon,arenaSummon,battle-duel,battle-cries,battle-aftermath,battle-spells,ai-trades,duel-series}.test.mjs'],
  'battle-rules': ['Команды и состояние боя', 'arena/match', 'battle-architecture', 'src/arena/{match,battleSession,battlecry,attacks,catalog,targets,history,spells,spellResolution,formation,strike,strikeResolution,stateDemo,aftermath}.ts src/domain/{creatureStates,auras,arenaRows}.ts src/animation/{poison,ice}.ts'],
  'battle-view': ['Поле и управление', 'arena/view', 'battle-architecture', 'src/arena/{view,assets,heroLayers,hand,instanceSurfaces,combat,targeting,aiming,guide,arrowCanvas,layout,options,controls,main,lab,duelUi,duelEffects,duelPlayback,pve,impactAudio,appearance,inspect,aimLayer,silenceArt}.ts arena/*'],
  app: ['Запуск и панели', 'main', 'arena standalone', 'src/* sandbox/index.html vite.config.ts scripts/*.mjs'],
  editor: ['Редактор карт', 'editor/main', 'cards battle-architecture', 'sandbox/editor/* src/editor/* src/domain/{cards,catalog,collection,abilityBuilder,spellCards,edits,factions,gallery,crop}.ts src/workshop/{cardArt,cardStore}.ts src/arena/catalog.ts'],
  catalog: ['Каталог и демо-раздача', 'domain/catalog', 'battle-architecture', 'src/domain/{cards,catalog,collection,abilityBuilder,spellCards,factions,edits,gallery,crop}.ts src/arena/{catalog,appearance,assets,stateDemo}.ts'],
  domain: ['Карты', 'domain/cards', 'hand', 'src/domain/**'],
  animation: ['Шкала и движение', 'animation/timeline', 'arena combat chains', 'src/animation/**'],
  scene: ['Отрисовка и ввод', 'scene/layout', 'arena combat', 'src/scene/**'],
  summon: ['Призыв существ', 'summon/main', 'summon', 'src/summon/** src/animation/summon.ts sandbox/summon/* scripts/standalone.mjs vite.config.ts'],
  creatures: ['Мастерская существ', 'creatures/main', 'standalone', 'src/creatures/* src/scene/creature/* src/scene/states/* sandbox/creatures/* src/heroes/timeline.ts src/ranges.ts scripts/standalone.mjs'],
  'card-frame': ['Рамка, фракция и редкость','workshop/cardFrame','cards',
    'src/{shared/cardSymbols,collection/filters,domain/factions,scene/statPaint,workshop/cardFrame,workshop/lettering,workshop/render,workshop/main,workshop/cardArt,arena/assets}.ts sandbox/cards/* scripts/standalone.mjs',
    'tests/{card-frame,card-lettering,workshop,gallery,creature-rarity-effects}.test.mjs'],
  'card-lettering': ['Лицевая сторона карты и поиск по школе','workshop/lettering','cards',
    'src/workshop/{lettering,layout,render,cardArt,cardText}.ts src/{editor/cropping,editor/abilityDialog,shared/gallery,collection/main,decks/main,domain/factions}.ts',
    'tests/{card-lettering,editor-art,workshop,gallery}.test.mjs'],
  cards: ['Мастерская карт', 'workshop/main', 'cards', 'src/workshop/** sandbox/cards/* scripts/standalone.mjs vite.config.ts'],
  'hand-focus': ['Крупный просмотр и доступность карт в бою','arena/handFocus','hand',
    'src/{arena/handFocus,arena/hand,animation/arenaSummon,arena/inspect,arena/instanceSurfaces,animation/hand,animation/handLayout,handInput,workshop/cardArt}.ts src/arena/style.css',
    'tests/{hand-focus,hand,battle-hand,battle-inspect}.test.mjs'],
  hand: ['Рука игрока', 'handInput', 'hand', 'src/**/hand*.ts src/{scene/card,domain/cards,workshop/render}.ts'],
  combat: ['Атака и гибель', 'animation/arena', 'arena combat',
    'src/scene/deaths/** src/**/{arena,aim,guide,impact,death,afterlife,motion,route,reflow,elements,material,presets,contour}.ts'],
  chains: ['Цепочки', 'animation/chains', 'chains', 'src/**/chain*.ts src/**/energy.ts'],
  magic: ['Заклинания', 'magicPanel', 'storm fire', 'src/**/{magic*,ice*,frost*,spells,thunder,tempest,electricity,*Art,fire*}.ts src/frost/audio.ts'],
  fire: ['Огонь', 'animation/fire', 'fire', 'src/**/fire*.ts src/magicPanel.ts public/audio/fire/mix.json'],
  storm: ['Гроза', 'animation/tempest', 'storm',
    'src/**/{tempest,thunder,electricity,cloudArt,lightningArt,magic,magicPanel,stormMixer}.ts public/audio/storm/mix.json'],
  audio: ['Звук и микшеры', 'audio', 'storm fire standalone', 'src/{audio,audioBuffer,armorAudio,actionSound,fireAudio,stormMixer,soundPanel}.ts src/heroes/matchSound.ts src/frost/audio.ts src/arena/{impactAudio,duelEffects,duelPlayback}.ts public/audio/*/mix.json'],
}

const arg = process.argv[2]?.replaceAll('\\', '/').replace(/^\.\//, '')
if (!arg) {
  for (const [name, [purpose, entry]] of Object.entries(modules))
    console.log(name, '—', purpose, '· src/' + entry + '.ts')
  process.exit(0)
}

const { default: ts } = await import('typescript')
const files = new Set(globSync(['src/**/*.*', 'tests/*.mjs', 'scripts/*.mjs',
  'arena/index.html', 'sandbox/index.html', 'sandbox/creatures/*', 'sandbox/cards/*', 'sandbox/summon/*', 'vite.config.ts', 'public/audio/*/mix.json']))
function dependencies(file) {
  if (!/\.(ts|mjs|html)$/.test(file)) return []
  const source = readFileSync(file, 'utf8')
  const imports = file.endsWith('.html')
    ? Array.from(source.matchAll(/(?:src|href)="([^"]+)"/g), match => match[1])
    : ts.preProcessFile(source, true, true).importedFiles.map(ref => ref.fileName)
  return imports.filter(name => name.startsWith('.')).map(name => {
    const base = path.join(path.dirname(file), name)
    return [base, base + '.ts', base + '/index.ts'].find(candidate => files.has(candidate))
  }).filter(Boolean)
}
function show(label, names) {
  console.log(label, [...new Set(names)].sort().join(' ') || '—')
}
const tests = [...files].filter(file => file.startsWith('tests/'))
if (Object.hasOwn(modules, arg)) {
  const [, , docs, patterns, focusedTests] = modules[arg]
  const related = new Set(globSync(patterns.split(' ')).filter(file => files.has(file)))
  show('Файлы', related)
  const selected = focusedTests ? globSync(focusedTests) : tests.filter(test =>
    dependencies(test).some(file => related.has(file)) || (arg === 'app' && test === 'tests/pages.test.mjs'))
  show('Тесты', [...selected, 'tests/boundaries.test.mjs'])
  show('Документы', docs.split(' ').map(name => 'docs/' + name + '.md'))
} else if (files.has(arg)) {
  show('Зависимости', dependencies(arg))
  show('Потребители', [...files].filter(file => dependencies(file).includes(arg)))
} else {
  console.error('Неизвестный модуль или путь. Карта модулей — npm run ctx')
  process.exitCode = 1
}
