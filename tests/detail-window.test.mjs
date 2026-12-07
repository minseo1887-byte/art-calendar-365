import test from 'node:test';
import assert from 'node:assert/strict';
import { windowBounds } from '../dist/detail-window.mjs';

const rect = { x: 100, y: 100, width: 700, height: 500 };
const viewport = { width: 1000, height: 800 };

test('keeps moved dialogs within the viewport', () => {
  assert.deepEqual(windowBounds(rect, 'move', 900, -800, viewport), { x: 292, y: 8, width: 700, height: 500 });
});

test('resizes inward to the minimum and outward to available space', () => {
  assert.deepEqual(windowBounds(rect, 'se', -900, -900, viewport), { x: 100, y: 100, width: 400, height: 300 });
  assert.deepEqual(windowBounds(rect, 'nw', -900, -900, viewport), { x: 8, y: 8, width: 792, height: 592 });
  assert.deepEqual(windowBounds(rect, 'w', 900, 0, viewport), { x: 400, y: 100, width: 400, height: 500 });
});
