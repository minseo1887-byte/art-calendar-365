import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adjacentResult, detailContent, readDetailContent, reflectionLabels } from '../dist/detail-content.mjs';

const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const { artworks } = read('../dist/data/artworks.json');
const config = read('../dist/data/detail-content.json');
const drafts = readDetailContent(config);

test('sample drafts use existing dates and valid related works', () => {
  assert.equal(drafts.size, config.works.length);
  assert.equal(drafts.size, 4);
  for (const [key, draft] of drafts) {
    assert.ok(artworks[key], key);
    assert.ok(draft.intro.length <= 100, key);
    assert.ok(draft.viewKeywords.length >= 2 && draft.viewKeywords.length <= 3, key);
    assert.ok(reflectionLabels[draft.reflection.type], key);
    for (const { dateKey } of draft.relatedArtworks ?? []) assert.ok(artworks[dateKey] && dateKey !== key, key);
  }
});

test('preserves original content and omits unfilled optional fields', () => {
  const work = artworks['02-29'];
  const content = detailContent(work);
  assert.equal(content.intro, work.connection + '\n' + work.question);
  assert.equal(content.originalActivity, work.activity);
  assert.deepEqual(content.viewKeywords, []);
  assert.equal(content.moreInfo, null);
  assert.equal(content.reflection, null);
  assert.equal(content.creativeIdea, undefined);
  assert.equal(detailContent({ ...work, commentary: '기존 해설' }).moreInfo.text, '기존 해설');
  const sample = detailContent(artworks['01-02'], drafts.get('01-02'));
  assert.equal(sample.creativeIdea, artworks['01-02'].activity);
  assert.equal(sample.originalActivity, null);
});

test('steps only through available results without wrapping or jumping into unrelated dates', () => {
  const keys = ['01-02', '06-08', '12-26'];
  assert.equal(adjacentResult(keys, '01-02', 1), '06-08');
  assert.equal(adjacentResult(keys, '06-08', -1), '01-02');
  assert.equal(adjacentResult(keys, '01-02', -1), undefined);
  assert.equal(adjacentResult(keys, '12-26', 1), undefined);
  assert.equal(adjacentResult(keys, '02-29', 1), undefined);
});
