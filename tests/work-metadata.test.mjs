import test from 'node:test';
import assert from 'node:assert/strict';
import { displayMetadata } from '../dist/work-metadata.mjs';

test('displays known data and explicitly supplied historical context only', () => {
  const work = { period: '근대', discipline: '회화', region: '유럽', year: null, materials: '' };
  assert.deepEqual(displayMetadata(work), [['매체', '회화'], ['지역·문화권', '유럽']]);
  assert.deepEqual(displayMetadata(work, { year: 1924, movement: '초현실주의' }), [
    ['제작 시기', '1924년 (20세기)'], ['매체', '회화'], ['지역·문화권', '유럽'], ['미술사조', '초현실주의'],
  ]);
  assert.deepEqual(displayMetadata({}, { historicalPeriod: '에도', materials: ' ' }), [['역사적 시대', '에도']]);
});

test('supports century-only display and separates optional presentation metadata', () => {
  assert.deepEqual(displayMetadata({}, {}, { centuries: [17] }), [['제작 시기', '17세기']]);
  assert.deepEqual(displayMetadata({}, { productionLabel: '에도 후기' }, { centuries: [19] }), [['제작 시기', '에도 후기']]);
});
