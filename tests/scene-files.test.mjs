import test from 'node:test';
import assert from 'node:assert/strict';
import { encodeScene, decodeScene } from '../js/scene-files.js';
import { createCustom, sanitizeCustom } from '../js/materials.js';

function fixture() {
  const width = 32, height = 32;
  const pixels = new Uint8Array(width * height * 4);
  for (let index = 0; index < pixels.length; index += 1) pixels[index] = (index * 31 + 17) % 256;
  const customs = Array.from({ length: 8 }, (_, slot) => createCustom(slot));
  customs[3] = sanitizeCustom({ enabled: true, name: 'Тестова рідина', kind: 'liquid', color: '#123abc', life: 0 }, 3);
  return { width, height, pixels, customs, scene: 'reactions', parameters: { gravity: 0.7, wind: -0.4, ambientTemp: -15 } };
}

test('ELEMENT scene round-trip preserves every GPU byte and custom material', () => {
  const original = fixture();
  const encoded = encodeScene(original);
  assert.ok(encoded.length > original.pixels.length);
  const decoded = decodeScene(encoded);
  assert.equal(decoded.width, 32);
  assert.equal(decoded.height, 32);
  assert.deepEqual(decoded.pixels, original.pixels);
  assert.equal(decoded.customs[3].name, 'Тестова рідина');
  assert.equal(decoded.customs[3].color, '#123abc');
  assert.equal(decoded.parameters.wind, -0.4);
  assert.equal(decoded.scene, 'reactions');
});

test('scene decoder rejects wrong magic, truncation and forged lengths', () => {
  const encoded = encodeScene(fixture());
  assert.throws(() => decodeScene(new Uint8Array(100)), /не файл сцени/);
  const wrongMagic = encoded.slice();
  wrongMagic[0] = 0;
  assert.throws(() => decodeScene(wrongMagic), /не файл сцени/);
  assert.throws(() => decodeScene(encoded.slice(0, -1)), /не збігається/);
  const forged = encoded.slice();
  new DataView(forged.buffer).setUint32(4, 99_999, true);
  assert.throws(() => decodeScene(forged), /заголовок/);
});

test('scene encoder validates dimensions and payload', () => {
  const original = fixture();
  assert.throws(() => encodeScene({ ...original, width: 1 }), /розміри/);
  assert.throws(() => encodeScene({ ...original, pixels: new Uint8Array(4) }), /масив/);
  assert.throws(() => encodeScene({ ...original, pixels: [] }), /масив/);
});
