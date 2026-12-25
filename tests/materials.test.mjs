import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAT, CUSTOM_BASE, CUSTOM_COUNT, KIND, MATERIALS, createCustom, sanitizeCustom,
  loadCustoms, saveCustoms, materialById, temperatureToByte, byteToTemperature,
  pressureToHpa, hexToRgb, auxForMaterial,
} from '../js/materials.js';

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
    data,
  };
}

test('built-in material IDs are unique and GPU-compatible bytes', () => {
  assert.equal(new Set(MATERIALS.map((entry) => entry.id)).size, MATERIALS.length);
  for (const entry of MATERIALS) {
    assert.ok(entry.id > 0 && entry.id <= 63);
    assert.ok(entry.id < CUSTOM_BASE || entry.id >= CUSTOM_BASE + CUSTOM_COUNT);
    assert.ok(/^#[0-9a-f]{6}$/.test(entry.color));
    assert.ok(Object.hasOwn(KIND, entry.kind.toUpperCase()) || entry.kind === 'energy');
    assert.ok(temperatureToByte(entry.temp) >= 0 && temperatureToByte(entry.temp) <= 255);
  }
});

test('extended catalog has 55 builtins without occupying custom scene IDs', () => {
  assert.equal(MATERIALS.length, 55);
  assert.equal(MAT.OZONE, 63);
  assert.equal(MAT.COAL, 32);
  for (const id of [MAT.COAL, MAT.CEMENT, MAT.LIQ_NITROGEN, MAT.COPPER, MAT.METHANE, MAT.CO2]) {
    assert.ok(materialById(id, []), `Missing extended material ${id}`);
  }
  assert.deepEqual(new Set(MATERIALS.map((entry) => entry.category)), new Set(['Порошки', 'Рідини', 'Гази й енергія', 'Тверді тіла']));
});

test('temperature mapping preserves endpoints and round-trips within one byte', () => {
  assert.equal(temperatureToByte(-100), 0);
  assert.equal(temperatureToByte(1200), 255);
  assert.equal(temperatureToByte(-500), 0);
  assert.equal(temperatureToByte(9000), 255);
  for (let byte = 0; byte < 256; byte += 1) {
    assert.ok(Math.abs(byteToTemperature(byte) - byteToTemperature(temperatureToByte(byteToTemperature(byte)))) < 5.2);
  }
  assert.equal(pressureToHpa(64), 1013);
});

test('custom material sanitation clamps every untrusted value', () => {
  const entry = sanitizeCustom({
    name: '<script>alert(1)</script>'.repeat(4), symbol: '', color: 'red', kind: 'unknown',
    temp: Infinity, density: -20, flammability: 7, conductivity: Number.NaN, life: 1000,
  }, 3);
  assert.equal(entry.id, CUSTOM_BASE + 3);
  assert.ok(entry.name.length <= 22);
  assert.equal(entry.color, '#70d6ff');
  assert.equal(entry.kind, 'powder');
  assert.equal(entry.temp, 20);
  assert.equal(entry.density, 0.05);
  assert.equal(entry.flammability, 1);
  assert.equal(entry.conductivity, 0);
  assert.equal(entry.life, 255);
});

test('all eight custom slots exist with deterministic defaults', () => {
  const customs = Array.from({ length: CUSTOM_COUNT }, (_, slot) => createCustom(slot));
  assert.equal(customs.length, 8);
  assert.equal(customs[0].name, 'Плазма');
  assert.equal(customs[1].name, 'Гель');
  assert.equal(customs.filter((entry) => entry.enabled).length, 2);
  customs.forEach((entry, slot) => assert.equal(entry.id, CUSTOM_BASE + slot));
});

test('storage round-trip preserves enabled customs and survives corrupt JSON', () => {
  const storage = memoryStorage();
  const customs = loadCustoms(storage);
  customs[4] = sanitizeCustom({ enabled: true, name: 'Ртуть', symbol: 'Hg', kind: 'liquid', color: '#abc123' }, 4);
  assert.equal(saveCustoms(customs, storage), true);
  const restored = loadCustoms(storage);
  assert.equal(restored[4].name, 'Ртуть');
  assert.equal(restored[4].kind, 'liquid');
  assert.equal(materialById(CUSTOM_BASE + 4, restored).color, '#abc123');
  storage.setItem('element-gpu-materials-v1', '{broken');
  assert.doesNotThrow(() => loadCustoms(storage));
  assert.equal(loadCustoms(storage)[0].name, 'Плазма');
});

test('disabled customs cannot be selected or painted', () => {
  const customs = loadCustoms(memoryStorage());
  assert.equal(materialById(CUSTOM_BASE + 7, customs), null);
  assert.equal(materialById(MAT.SAND, customs).name, 'Пісок');
  assert.equal(materialById(MAT.EMPTY, customs).name, 'Пустота');
  assert.equal(materialById(254, customs), null);
});

test('special auxiliary values are distinct from temperature and pressure', () => {
  const customs = loadCustoms(memoryStorage());
  assert.equal(auxForMaterial(materialById(MAT.ACID, customs)), 245);
  assert.equal(auxForMaterial(materialById(MAT.SPARK, customs)), 255);
  assert.equal(auxForMaterial(materialById(MAT.WATER, customs)), 0);
  assert.ok(auxForMaterial(materialById(MAT.FIRE, customs)) > 0);
});

test('hex conversion is stable and invalid colors use a safe fallback', () => {
  assert.deepEqual(hexToRgb('#ff0080'), [255, 0, 128]);
  assert.deepEqual(hexToRgb('invalid'), [112, 214, 255]);
});
