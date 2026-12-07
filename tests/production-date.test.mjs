import test from 'node:test';
import assert from 'node:assert/strict';
import { productionCenturies, productionLabel } from '../dist/production-date.mjs';

test('classifies BCE and CE ranges inclusively, without a year or century zero', () => {
  assert.deepEqual(productionCenturies({ startYear: -101, endYear: 101 }), ['기원전 2세기', '기원전 1세기', '1세기', '2세기']);
  assert.deepEqual(productionCenturies({ startYear: 1700, endYear: 1701 }), ['17세기', '18세기']);
  assert.deepEqual(productionCenturies({ startYear: -100, endYear: -1 }), ['기원전 1세기']);
  assert.deepEqual(productionCenturies({ startYear: 0 }), []);
  assert.deepEqual(productionCenturies({ startYear: 4, endYear: 3 }), []);
});

test('formats verified years, approximate ranges, explicit centuries and prehistory', () => {
  assert.equal(productionLabel({ startYear: 1656 }), '1656년 (17세기)');
  assert.equal(productionLabel({ startYear: -1350, approximate: true }), '약 기원전 1350년 (기원전 14세기)');
  assert.equal(productionLabel({ startYear: 1830, endYear: 1832, approximate: true }), '약 1830년–1832년 (19세기)');
  assert.equal(productionLabel({ category: 'prehistory' }), '선사시대');
  assert.equal(productionLabel({ startYear: 2002, ongoing: true }), '2002년–현재 (21세기)');
  assert.equal(productionLabel({ centuries: [-2] }), '기원전 2세기');
  assert.equal(productionLabel({}), '');
});

test('accepts explicitly documented centuries but not dynasties and style labels', () => {
  assert.deepEqual(productionCenturies({ sourceText: '19세기 초' }), ['19세기']);
  assert.equal(productionLabel({ sourceText: '12세기 전반' }), '12세기 전반');
  assert.deepEqual(productionCenturies({ sourceText: '기원전 5세기 중반' }), ['기원전 5세기']);
  assert.equal(productionLabel({ centuries: [17], sourceText: 'c.1665 / About 1670' }), '17세기');
  for (const sourceText of ['에도', '조선', '르네상스', '현대', '17세기 추정 불가']) {
    assert.deepEqual(productionCenturies({ sourceText }), []);
  }
  assert.deepEqual(productionCenturies({ startYear: 1700, endYear: 1701, centuries: [19] }), ['17세기', '18세기']);
});
