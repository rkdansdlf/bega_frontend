import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { BASELINE_DIR, comparePixels, SCREENS, THRESHOLDS } from './design-snapshots.mjs';

const image = (width, height, fill) => ({ width, height, data: Buffer.alloc(width * height * 4, fill) });

test('identical frames have no changed pixels', () => {
  assert.equal(comparePixels(image(10, 10, 200), image(10, 10, 200)).changed, 0);
});

test('a 16-step colour swap on a 56px button exceeds the limit', () => {
  // green-900 (20,83,45) vs primary-dark (27,67,56): the E-3 escape.
  const a = image(200, 200, 255);
  const b = image(200, 200, 255);
  for (let y = 0; y < 56; y += 1) {
    for (let x = 0; x < 56; x += 1) {
      const i = (y * 200 + x) * 4;
      a.data.set([27, 67, 56, 255], i);
      b.data.set([20, 83, 45, 255], i);
    }
  }
  assert.ok(comparePixels(a, b).changed > THRESHOLDS.maxPixels);
});

test('a size change is reported as a mismatch', () => {
  assert.equal(comparePixels(image(10, 10, 0), image(10, 12, 0)).sizeMismatch, true);
});

test('every screen has a reviewed baseline and a unique name', () => {
  const names = SCREENS.map((s) => s.name);
  assert.equal(new Set(names).size, names.length);
  for (const name of names) assert.ok(existsSync(path.join(BASELINE_DIR, `${name}.png`)), `missing baseline for ${name}`);
});
