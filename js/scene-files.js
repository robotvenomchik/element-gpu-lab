import { CUSTOM_COUNT, createCustom, sanitizeCustom } from './materials.js';

const MAGIC = [0x45, 0x4c, 0x4d, 0x32]; // ELM2
const PREFIX_BYTES = 8;
const MAX_HEADER_BYTES = 100_000;
const MAX_SCENE_CELLS = 1_000_000;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function validDimensions(width, height) {
  return Number.isInteger(width) && Number.isInteger(height) &&
    width >= 32 && height >= 32 && width <= 1024 && height <= 1024 &&
    width * height <= MAX_SCENE_CELLS;
}

export function encodeScene({ width, height, pixels, customs = [], parameters = {}, scene = 'custom' }) {
  if (!validDimensions(width, height)) throw new Error('Некоректні розміри сцени.');
  if (!(pixels instanceof Uint8Array) || pixels.length !== width * height * 4) {
    throw new Error('Некоректний масив GPU-стану.');
  }
  const header = textEncoder.encode(JSON.stringify({
    format: 'element-scene', version: 2, width, height, scene, parameters,
    savedAt: new Date().toISOString(),
    customs: Array.from({ length: CUSTOM_COUNT }, (_, slot) => sanitizeCustom(customs[slot] || createCustom(slot), slot)),
  }));
  if (header.length > MAX_HEADER_BYTES) throw new Error('Заголовок сцени завеликий.');
  const output = new Uint8Array(PREFIX_BYTES + header.length + pixels.length);
  output.set(MAGIC, 0);
  new DataView(output.buffer).setUint32(4, header.length, true);
  output.set(header, PREFIX_BYTES);
  output.set(pixels, PREFIX_BYTES + header.length);
  return output;
}

export function decodeScene(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.length < PREFIX_BYTES + 2 || !MAGIC.every((byte, index) => bytes[index] === byte)) {
    throw new Error('Це не файл сцени ELEMENT.');
  }
  const headerLength = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(4, true);
  if (headerLength <= 0 || headerLength > MAX_HEADER_BYTES || PREFIX_BYTES + headerLength > bytes.length) {
    throw new Error('Пошкоджений заголовок сцени.');
  }
  let header;
  try {
    header = JSON.parse(textDecoder.decode(bytes.subarray(PREFIX_BYTES, PREFIX_BYTES + headerLength)));
  } catch {
    throw new Error('Не вдалося прочитати метадані сцени.');
  }
  const { width, height } = header;
  if (header.format !== 'element-scene' || header.version !== 2 || !validDimensions(width, height)) {
    throw new Error('Непідтримувана версія або розміри сцени.');
  }
  const pixelStart = PREFIX_BYTES + headerLength;
  if (bytes.length !== pixelStart + width * height * 4) throw new Error('Розмір GPU-даних не збігається із заголовком.');
  const customs = Array.from({ length: CUSTOM_COUNT }, (_, slot) => {
    const saved = Array.isArray(header.customs) ? header.customs[slot] : null;
    return saved ? sanitizeCustom(saved, slot) : createCustom(slot);
  });
  return {
    width, height, customs,
    pixels: bytes.slice(pixelStart),
    parameters: header.parameters && typeof header.parameters === 'object' ? header.parameters : {},
    scene: typeof header.scene === 'string' ? header.scene.slice(0, 40) : 'custom',
    savedAt: header.savedAt || null,
  };
}
