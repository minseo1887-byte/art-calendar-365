import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adjacentDay, monthLayout, seoulToday } from '../dist/calendar.mjs';
import { indexWorks, matches, optionsFor } from '../dist/search.mjs';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const data = read('../dist/data/artworks.json');
const topics = read('../dist/data/explore-topics.json');
const production = read('../dist/data/production-dates.json');
const index = indexWorks(Object.values(data.artworks), read('../dist/data/search-aliases.json'), topics.works, production);
const search = criteria => index.filter(entry => matches(entry, criteria)).map(({ work }) => work.id);

test('has every perpetual date, including February 29', () => {
  const dates = new Set();
  let date = '01-01';
  for (let i = 0; i < 366; i++) {
    assert.ok(data.artworks[date]);
    dates.add(date);
    date = adjacentDay(date, 1);
  }
  assert.equal(dates.size, 366);
  assert.equal(date, '01-01');
  assert.equal(search({}).length, 366);
  assert.deepEqual(search({ query: '2월 29일', century: '20세기' }), ['02-29']);
  assert.deepEqual(search({ query: '02-29' }), ['02-29']);
  assert.equal(monthLayout(2027, 1).weeks, 6);
  assert.equal(monthLayout(1900, 2).days, 28);
  assert.equal(monthLayout(2000, 2).days, 29);
  assert.deepEqual(seoulToday(new Date('2026-01-31T15:00:00Z')), { year: 2026, month: 2, day: 1 });
});

test('finds partial Korean and English aliases, ignoring English accents and case', () => {
  assert.ok(search({ query: '진주 귀걸' }).includes('01-19'));
  assert.ok(search({ query: 'VERME' }).includes('01-19'));
  assert.ok(search({ query: 'DURER' }).includes('01-09'));
  assert.ok(search({ query: 'self expression' }).includes('01-01'));
  assert.deepEqual(search({ query: 'nevermatches123456' }), []);
});

test('combines filters and preserves multiple source tags', () => {
  assert.deepEqual(search({ query: '진주 귀걸이', media: '회화', century: '17세기', region: '유럽' }), ['01-19']);
  assert.deepEqual(search({ query: '진주 귀걸이', media: '회화', century: '18세기', region: '유럽' }), []);
  const record = indexWorks([{ discipline: '설치·조각', region: '유럽·북아메리카', period: '현대' }])[0];
  assert.deepEqual(record.media, ['조각', '설치']);
  assert.deepEqual(record.region, ['유럽', '아메리카']);
  assert.deepEqual(record.century, []);
  assert.deepEqual(optionsFor(index, 'century'), ['선사시대', '기원전 14세기', '12세기', '16세기', '17세기', '19세기', '20세기', '21세기']);
  for (const [key, date] of Object.entries(production)) {
    assert.ok(data.artworks[key]);
    assert.ok(date.source.startsWith('https://'));
    assert.ok(index.find(entry => entry.work.id === key).century.length > 0);
  }
});

test('retains artwork search terms independently from the century filter', () => {
  assert.ok(search({ query: '다색 목판화', century: '19세기' }).includes('01-02'));
  assert.ok(search({ query: 'surrealism' }).includes('04-24'));
  assert.ok(search({ query: '르네상스' }).includes('01-09'));
  assert.ok(!search({ query: 'surrealism', century: '20세기' }).includes('04-24'));
});

test('checks all sourced production dates and the main century result counts', () => {
  assert.equal(index.length, 366);
  assert.equal(index.filter(entry => entry.century.length).length, Object.keys(production).length);
  for (const key of Object.keys(production)) {
    assert.ok(index.some(entry => entry.work.id === key && entry.century.length), key);
  }
  assert.deepEqual(search({ century: '17세기' }), ['01-19', '03-08', '10-05', '12-26']);
  for (const [century, count] of [['19세기', 5], ['20세기', 14], ['21세기', 5]]) {
    assert.equal(search({ century }).length, count, century);
  }
});
