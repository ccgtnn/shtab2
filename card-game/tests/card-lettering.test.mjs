import {matchesCard,cardText} from '../src/workshop/cardText.ts'
import {discoveryCatalog} from '../src/release/cardPool.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {wrap as balancedLines} from '../src/workshop/layout.ts'
import {cardType,emphasis} from '../src/workshop/lettering.ts'

const measure=s=>s.length
test('Школа дополняет тип только у заклинания, племя сохраняется',()=>{
  assert.equal(cardType({kind:'spell',school:'ice'}),'Заклинание · Лёд')
  assert.equal(cardType({kind:'spell',school:'none'}),'Заклинание')
  assert.equal(cardType({kind:'weapon',school:'fire'}),'Оружие')
  assert.equal(cardType({kind:'creature',tribe:'spore'}),'Спора')
})
test('Строки сбалансированы, короткие предлоги и величины остаются со словом',()=>{
  assert.deepEqual(balancedLines('Герой наносит всем 2 урона.',21,measure),['Герой наносит','всем 2 урона.'])
  assert.deepEqual(balancedLines('Верните карту в руку',15,measure),['Верните','карту в руку'])
  assert.deepEqual(balancedLines('Нанесите врагу 3 урона',16,measure),['Нанесите','врагу 3 урона'])
  assert.deepEqual(balancedLines('А Б В',8,measure),['А Б В'])
})
test('Текст сохраняется при переносах, включая длинное слово и пустую способность',()=>{
  assert.deepEqual(balancedLines('',200,measure),[])
  const text='Провокация · Боевой клич: призовите существо.'
  for(let w=5;w<50;w++){
    const rows=balancedLines(text,w,measure)
    assert.equal(rows.join(' '),text)
    assert.ok(rows.every(line=>line.length<=w||!line.includes(' ')))
  }
})
test('Подсветка отличает ключевое слово от части другого слова',()=>{
  assert.deepEqual(emphasis('Боевой клич: нанесите 2 урона.'),['Боевой клич:'])
  assert.deepEqual(emphasis('Натиск · Провокация'),['Натиск','Провокация'])
  assert.deepEqual(emphasis('Ядовитый туман'),[])
})

test('Школа доступна по поиску с ё и е, у карты без школы нет ложной метки',()=>{
  const spell={kind:'spell',name:'Полярная ночь',school:'ice',description:'Заморозьте цель.'}
  for(const query of ['ЛЕД','лёд','полярная','заморозьте'])assert.ok(matchesCard(spell,query))
  assert.equal(matchesCard({...spell,school:'none'},'лед'),false)
})

test('Первый выпуск сохраняет весь текст и названия при разбиении на строки',()=>{
  const cards=discoveryCatalog({})
  assert.equal(cards.length,94)
  for(const card of cards){
    for(const text of [card.name,cardText(card,true)]){
      assert.equal(balancedLines(text,28,measure).join(' '),text.trim().replace(/\s+/g,' '),card.name)
    }
  }
})
