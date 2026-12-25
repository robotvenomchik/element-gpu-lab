import {
  MAT, CUSTOM_BASE, CUSTOM_COUNT, KIND_LABELS, MATERIALS,
  loadCustoms, saveCustoms, allMaterials, materialById, sanitizeCustom, auxForMaterial,
} from './materials.js';
import { GpuSandEngine, VIEW_MODES } from './engine.js';
import { PRESETS, loadPreset } from './presets.js';
import { encodeScene, decodeScene } from './scene-files.js';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const canvas = $('#sand-canvas');
const overlay = $('#overlay-canvas');
const viewport = $('#viewport');
const overlayContext = overlay.getContext('2d');
const numberFormat = new Intl.NumberFormat('uk-UA');
const escapeHtml = (value) => String(value).replace(/[&<>'"]/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
}[character]));

let customs = loadCustoms();
let engine;
try {
  engine = new GpuSandEngine(canvas, { width: 384, height: 216, customs });
} catch (error) {
  $('#fatal-error').hidden = false;
  $('#fatal-message').textContent = error.message;
  throw error;
}

const state = {
  running: true,
  speed: 1,
  selectedId: MAT.SAND,
  tool: 'brush',
  brushSize: 6,
  viewMode: VIEW_MODES.MATERIAL,
  showGrid: false,
  pointer: { down: false, inside: false, erase: false, start: null, last: null, current: null },
  scene: 'playground',
  interacted: false,
  focus: false,
  recording: false,
  materialCategory: 'all',
};

let toastTimer;
function toast(message) {
  const element = $('#toast');
  element.textContent = message;
  element.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('visible'), 2600);
}

const undoStack = [];
const redoStack = [];
const HISTORY_LIMIT = 6;

function captureScene() {
  return {
    width: engine.width,
    height: engine.height,
    pixels: engine.readState(),
    customs: customs.map((entry) => ({ ...entry })),
    scene: state.scene,
    parameters: {
      gravity: engine.gravity,
      wind: engine.wind,
      heatRate: engine.heatRate,
      ambientTemp: engine.ambientTemp,
      reactions: engine.reactions,
    },
  };
}

function syncEnvironmentControls() {
  $('#gravity-input').value = engine.gravity;
  $('#gravity-output').textContent = `${engine.gravity.toFixed(2)}×`;
  $('#wind-input').value = engine.wind;
  $('#wind-output').textContent = Math.abs(engine.wind) < 0.01 ? 'Штиль' : `${Math.abs(engine.wind).toFixed(2)} ${engine.wind < 0 ? '←' : '→'}`;
  $('#heat-input').value = engine.heatRate;
  $('#heat-output').textContent = `${engine.heatRate.toFixed(2)}×`;
  $('#ambient-input').value = engine.ambientTemp;
  $('#ambient-output').textContent = `${engine.ambientTemp} °C`;
  $('#reactions-input').checked = engine.reactions;
  $$('#gravity-input, #wind-input, #heat-input, #ambient-input').forEach(setRangeFill);
}

function updateHistoryButtons() {
  $('#undo-button').disabled = !undoStack.length;
  $('#redo-button').disabled = !redoStack.length;
}

function pushHistory() {
  undoStack.push(captureScene());
  if (undoStack.length > HISTORY_LIMIT) undoStack.shift();
  redoStack.length = 0;
  updateHistoryButtons();
}

function restoreScene(snapshot) {
  customs = snapshot.customs.map((entry, slot) => ({ ...entry, id: entry.id ?? 24 + slot }));
  engine.setCustoms(customs);
  engine.restoreState(snapshot.pixels, snapshot.width, snapshot.height);
  Object.assign(engine, {
    gravity: Number(snapshot.parameters?.gravity ?? 1),
    wind: Number(snapshot.parameters?.wind ?? 0),
    heatRate: Number(snapshot.parameters?.heatRate ?? 1),
    ambientTemp: Number(snapshot.parameters?.ambientTemp ?? 20),
    reactions: snapshot.parameters?.reactions !== false,
  });
  state.scene = snapshot.scene || 'custom';
  const preset = PRESETS.find((entry) => entry.id === state.scene);
  $('#scene-title').textContent = preset?.name || 'Власна сцена';
  $('#preset-select').value = preset ? state.scene : 'blank';
  $('#resolution-select').value = `${engine.width}x${engine.height}`;
  $('#resolution-label').textContent = `${engine.width} × ${engine.height}`;
  $('#cell-count').textContent = numberFormat.format(engine.cellCount);
  if (!materialById(state.selectedId, customs)) state.selectedId = MAT.SAND;
  saveCustoms(customs);
  renderPalette($('#material-search').value);
  updateSelectedCard();
  syncEnvironmentControls();
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(captureScene());
  restoreScene(undoStack.pop());
  updateHistoryButtons();
  toast('Останню зміну скасовано');
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(captureScene());
  restoreScene(redoStack.pop());
  updateHistoryButtons();
  toast('Зміну повернено');
}

$('#undo-button').addEventListener('click', undo);
$('#redo-button').addEventListener('click', redo);

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

$('#export-button').addEventListener('click', () => {
  const scene = captureScene();
  const bytes = encodeScene(scene);
  downloadBlob(new Blob([bytes], { type: 'application/octet-stream' }), `element-${state.scene}-${Date.now()}.element`);
  toast('Сцену експортовано разом із матеріалами й середовищем');
});
$('#import-button').addEventListener('click', () => $('#scene-file-input').click());
$('#scene-file-input').addEventListener('change', async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  try {
    if (file.size > 4_100_000) throw new Error('Файл сцени перевищує 4 МБ.');
    const decoded = decodeScene(await file.arrayBuffer());
    pushHistory();
    restoreScene(decoded);
    toast(`Сцену «${file.name}» відновлено на GPU`);
  } catch (error) {
    toast(`Імпорт неможливий: ${error.message}`);
  } finally {
    event.target.value = '';
  }
});

function setRangeFill(input) {
  const value = (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min)) * 100;
  input.style.setProperty('--fill', `${value}%`);
}
$$('input[type="range"]').forEach((input) => {
  setRangeFill(input);
  input.addEventListener('input', () => setRangeFill(input));
});

function renderPalette(filter = '') {
  const query = filter.trim().toLocaleLowerCase('uk');
  const list = $('#material-list');
  list.replaceChildren();
  const entries = allMaterials(customs).filter((entry) => {
    if (state.materialCategory !== 'all' && entry.category !== state.materialCategory) return false;
    const haystack = `${entry.name} ${entry.symbol} ${KIND_LABELS[entry.kind] || ''} ${entry.category}`.toLocaleLowerCase('uk');
    return !query || haystack.includes(query);
  });
  const groups = [...new Set(entries.map((entry) => entry.category))];
  for (const category of groups) {
    const section = document.createElement('section');
    section.className = 'material-group';
    const title = document.createElement('div');
    title.className = 'material-group-title';
    title.textContent = category;
    section.append(title);
    const grid = document.createElement('div');
    grid.className = 'material-grid';
    for (const entry of entries.filter((item) => item.category === category)) {
      const button = document.createElement('button');
      button.className = `material-button${entry.custom ? ' custom' : ''}${entry.id === state.selectedId ? ' active' : ''}`;
      button.dataset.id = entry.id;
      button.style.setProperty('--material-color', entry.color);
      button.title = entry.custom ? `${entry.description} Двічі клацніть, щоб редагувати.` : entry.description;
      button.setAttribute('aria-pressed', entry.id === state.selectedId ? 'true' : 'false');
      button.innerHTML = `
        <span class="material-swatch">${escapeHtml(entry.symbol)}</span>
        <span class="material-label"><strong>${escapeHtml(entry.name)}</strong><small>${escapeHtml(KIND_LABELS[entry.kind] || 'енергія')}</small></span>
        ${entry.hotkey ? `<span class="material-hotkey">${entry.hotkey}</span>` : ''}
        ${entry.custom ? '<span class="material-edit" title="Редагувати"><svg><use href="#i-brush"/></svg></span>' : ''}`;
      grid.append(button);
    }
    section.append(grid);
    list.append(section);
  }
  if (!entries.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-search';
    empty.textContent = 'Нічого не знайдено. Спробуйте іншу назву або створіть власний матеріал.';
    list.append(empty);
  }
  const total = MATERIALS.length + customs.filter((entry) => entry.enabled).length;
  $('#material-count').textContent = entries.length === total ? total : `${entries.length}/${total}`;
  $('#material-count').title = `${total} доступних матеріалів, ${entries.length} у поточному фільтрі`;
}

function updateSelectedCard() {
  const entry = materialById(state.selectedId, customs);
  if (!entry) return;
  $('#selected-swatch').textContent = entry.symbol;
  $('#selected-swatch').style.color = entry.color;
  $('#selected-swatch').style.background = `${entry.color}18`;
  $('#selected-swatch').style.borderColor = `${entry.color}55`;
  $('#selected-name').textContent = entry.name;
  $('#selected-description').textContent = entry.description;
}

function selectMaterial(id) {
  if (!materialById(id, customs)) return;
  state.selectedId = id;
  if (['eraser', 'heat', 'cool', 'blast'].includes(state.tool)) setTool('brush');
  updateSelectedCard();
  $$('.material-button').forEach((button) => {
    const active = Number(button.dataset.id) === id;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

$('#material-list').addEventListener('click', (event) => {
  const edit = event.target.closest('.material-edit');
  const button = event.target.closest('.material-button');
  if (!button) return;
  const id = Number(button.dataset.id);
  if (edit) openEditor(id - CUSTOM_BASE);
  else selectMaterial(id);
});
$('#material-list').addEventListener('dblclick', (event) => {
  const button = event.target.closest('.material-button.custom');
  if (button) openEditor(Number(button.dataset.id) - CUSTOM_BASE);
});
$('#material-search').addEventListener('input', (event) => renderPalette(event.target.value));
$('#category-filters').addEventListener('click', (event) => {
  const button = event.target.closest('[data-category]');
  if (!button) return;
  state.materialCategory = button.dataset.category;
  $$('#category-filters [data-category]').forEach((entry) => {
    const active = entry === button;
    entry.classList.toggle('active', active);
    entry.setAttribute('aria-pressed', String(active));
  });
  renderPalette($('#material-search').value);
});

function setTool(tool) {
  state.tool = tool;
  $$('.tool').forEach((button) => {
    const active = button.dataset.tool === tool;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}
$$('.tool').forEach((button) => button.addEventListener('click', () => setTool(button.dataset.tool)));

function setBrushSize(value) {
  state.brushSize = Math.max(0, Math.min(32, Math.round(value)));
  $('#brush-size').textContent = `${state.brushSize} px`;
  $('#brush-size-fill').style.width = `${(state.brushSize + 1) / 33 * 100}%`;
}
$('#brush-smaller').addEventListener('click', () => setBrushSize(state.brushSize - 1));
$('#brush-larger').addEventListener('click', () => setBrushSize(state.brushSize + 1));

function isContinuousTool() {
  return ['brush', 'eraser', 'heat', 'cool', 'blast'].includes(state.tool);
}

function brushOptions(erase = false, density = 1) {
  const id = erase || state.tool === 'eraser' ? MAT.EMPTY : state.selectedId;
  const entry = materialById(id, customs);
  const operations = { heat: 1, cool: 2, blast: 3 };
  return {
    id,
    radius: state.brushSize,
    temp: entry?.temp ?? engine.ambientTemp,
    aux: auxForMaterial(entry),
    density,
    operation: erase ? 0 : (operations[state.tool] || 0),
    strength: 1,
  };
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: Math.max(0, Math.min(engine.width - 1, Math.floor((event.clientX - rect.left) / rect.width * engine.width))),
    y: Math.max(0, Math.min(engine.height - 1, Math.floor((1 - (event.clientY - rect.top) / rect.height) * engine.height))),
  };
}

function pickMaterial(point) {
  const probe = engine.probe(point.x, point.y);
  updateProbe(point);
  if (probe.id !== MAT.EMPTY && materialById(probe.id, customs)) {
    selectMaterial(probe.id);
    setTool('brush');
    toast(`Обрано: ${materialById(probe.id, customs).name}`);
  }
}

canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0 && event.button !== 2) return;
  event.preventDefault();
  const point = canvasPoint(event);
  state.interacted = true;
  $('#canvas-hint').classList.add('dismissed');
  if (event.altKey || state.tool === 'picker') {
    pickMaterial(point);
    return;
  }
  pushHistory();
  canvas.setPointerCapture(event.pointerId);
  Object.assign(state.pointer, {
    down: true, inside: true, start: point, last: point, current: point,
    erase: event.button === 2 || state.tool === 'eraser',
  });
  if (isContinuousTool()) {
    engine.paintLine(point, point, brushOptions(state.pointer.erase, event.ctrlKey ? 0.32 : 1));
  }
});

canvas.addEventListener('pointermove', (event) => {
  const point = canvasPoint(event);
  state.pointer.current = point;
  state.pointer.inside = true;
  $('#coordinates').textContent = `X ${String(point.x).padStart(3, '0')} · Y ${String(point.y).padStart(3, '0')}`;
  if (state.pointer.down && isContinuousTool()) {
    engine.paintLine(state.pointer.last, point, brushOptions(state.pointer.erase, event.ctrlKey ? 0.32 : 1));
    state.pointer.last = point;
  }
  updateProbeThrottled(point);
});

function finishPointer(event) {
  if (!state.pointer.down) return;
  const point = canvasPoint(event);
  if (state.tool === 'line') {
    engine.paintLine(state.pointer.start, point, brushOptions(state.pointer.erase));
  } else if (state.tool === 'rect') {
    engine.paintRect(state.pointer.start, point, { ...brushOptions(state.pointer.erase), filled: !event.shiftKey });
  }
  state.pointer.down = false;
  state.pointer.start = null;
  state.pointer.last = null;
  if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
}
canvas.addEventListener('pointerup', finishPointer);
canvas.addEventListener('pointercancel', (event) => {
  state.pointer.down = false;
  if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
});
canvas.addEventListener('pointerleave', () => { state.pointer.inside = false; });
canvas.addEventListener('pointerenter', (event) => {
  state.pointer.inside = true;
  state.pointer.current = canvasPoint(event);
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

let lastProbeTime = 0;
function updateProbeThrottled(point) {
  const now = performance.now();
  if (now - lastProbeTime < 70) return;
  lastProbeTime = now;
  updateProbe(point);
}

function updateProbe(point) {
  const probe = engine.probe(point.x, point.y);
  const entry = materialById(probe.id, customs);
  $('#probe-swatch').textContent = entry?.symbol || '?';
  $('#probe-swatch').style.color = entry?.color || '#8291a0';
  $('#probe-swatch').style.background = `${entry?.color || '#8291a0'}16`;
  $('#probe-swatch').style.borderColor = `${entry?.color || '#8291a0'}45`;
  $('#probe-name').textContent = entry?.name || `Невідомий матеріал ${probe.id}`;
  $('#probe-position').textContent = `X ${probe.x} · Y ${probe.y}`;
  $('#probe-id').textContent = `ID ${String(probe.id).padStart(2, '0')}`;
  $('#probe-temp').innerHTML = `${probe.temperature.toFixed(1)} <small>°C</small>`;
  $('#probe-pressure').innerHTML = `${numberFormat.format(probe.pressure)} <small>гПа</small>`;
  const conductor = probe.id === MAT.METAL || probe.id === MAT.WATER || probe.id === MAT.SPARK || probe.id === MAT.MERCURY || probe.id === MAT.NEON || probe.id === MAT.COPPER || probe.id === MAT.GOLD ||
    ((entry?.conductivity || 0) > 0.12 && (!entry?.custom || entry.life === 0));
  $('#probe-aux-label').textContent = conductor ? 'ЕЛЕКТРИЧНИЙ ЗАРЯД' : (probe.id === MAT.ACID ? 'КОНЦЕНТРАЦІЯ' : 'РЕСУРС / ЧАС ЖИТТЯ');
  $('#probe-aux').innerHTML = `${probe.aux} <small>/ 255</small>`;
}

function drawOverlay() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  const context = overlayContext;
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.clearRect(0, 0, rect.width, rect.height);
  const pointer = state.pointer;
  if (!pointer.inside || !pointer.current) return;
  const point = pointer.current;
  const screen = (cell) => ({
    x: (cell.x + 0.5) / engine.width * rect.width,
    y: (1 - (cell.y + 0.5) / engine.height) * rect.height,
  });
  const current = screen(point);
  const entry = materialById(pointer.erase || state.tool === 'eraser' ? MAT.EMPTY : state.selectedId, customs);
  const toolColors = { heat: '#ff9b62', cool: '#7cdcff', blast: '#c5a0ff' };
  const color = pointer.erase || state.tool === 'eraser' ? '#ff8c82' : (toolColors[state.tool] || entry?.color || '#79e3bd');
  const radius = Math.max(3, (state.brushSize + 0.5) / engine.width * rect.width);

  context.save();
  context.strokeStyle = color;
  context.fillStyle = `${color}18`;
  context.lineWidth = 1;
  if (pointer.down && state.tool === 'line') {
    const start = screen(pointer.start);
    context.setLineDash([5, 4]);
    context.beginPath(); context.moveTo(start.x, start.y); context.lineTo(current.x, current.y); context.stroke();
    context.setLineDash([]);
    context.beginPath(); context.arc(start.x, start.y, 3, 0, Math.PI * 2); context.fill();
  } else if (pointer.down && state.tool === 'rect') {
    const start = screen(pointer.start);
    context.setLineDash([5, 4]);
    context.fillRect(start.x, start.y, current.x - start.x, current.y - start.y);
    context.strokeRect(start.x, start.y, current.x - start.x, current.y - start.y);
  } else {
    context.beginPath(); context.arc(current.x, current.y, radius, 0, Math.PI * 2); context.fill(); context.stroke();
    context.beginPath(); context.moveTo(current.x - 3, current.y); context.lineTo(current.x + 3, current.y); context.stroke();
  }
  context.restore();
}

function fitOverlay() {
  const rect = overlay.getBoundingClientRect();
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  overlay.width = Math.max(1, Math.round(rect.width * dpr));
  overlay.height = Math.max(1, Math.round(rect.height * dpr));
}
new ResizeObserver(() => {
  engine.fitCanvas();
  fitOverlay();
}).observe(viewport);

function setRunning(running) {
  state.running = running;
  $('#play-button use').setAttribute('href', running ? '#i-pause' : '#i-play');
  $('#play-button').title = running ? 'Пауза (Пробіл)' : 'Продовжити (Пробіл)';
  viewport.classList.toggle('paused', !running);
  $('#run-state').textContent = running ? 'СИМУЛЯЦІЯ АКТИВНА' : 'ПАУЗА · ПОЛЕ СТАБІЛЬНЕ';
  $('#footer-status').textContent = running ? 'Усі обчислення виконуються на GPU' : 'Пауза · GPU очікує наступного кроку';
}
$('#play-button').addEventListener('click', () => setRunning(!state.running));
$('#step-button').addEventListener('click', () => {
  setRunning(false);
  engine.step();
});
$('#clear-button').addEventListener('click', () => {
  pushHistory();
  engine.clear();
  state.scene = 'blank';
  $('#preset-select').value = 'blank';
  $('#scene-title').textContent = 'Чисте поле';
  toast('Поле очищено · фонові параметри відновлено');
});

function setView(mode) {
  state.viewMode = Number(mode);
  $$('[data-view]').forEach((button) => {
    const active = Number(button.dataset.view) === state.viewMode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const legend = $('#view-legend');
  legend.hidden = state.viewMode === VIEW_MODES.MATERIAL;
  legend.dataset.mode = state.viewMode;
  const legends = {
    1: ['ТЕМПЕРАТУРА', '−100 °C', '1200 °C'],
    2: ['ЛОКАЛЬНИЙ ТИСК', '0 гПа', '≈ 4000 гПа'],
    3: ['ЕЛЕКТРИЧНИЙ ЗАРЯД', '0', '255'],
  };
  const [title, min, max] = legends[state.viewMode] || legends[1];
  $('#legend-title').textContent = title;
  $('#legend-min').textContent = min;
  $('#legend-max').textContent = max;
}
$$('[data-view]').forEach((button) => button.addEventListener('click', () => setView(button.dataset.view)));

$('#speed-select').addEventListener('change', (event) => {
  state.speed = Number(event.target.value);
  $('#steps-value').textContent = `${state.speed} кроки / кадр`;
});
$('#gravity-input').addEventListener('input', (event) => {
  engine.gravity = Number(event.target.value);
  $('#gravity-output').textContent = `${engine.gravity.toFixed(2)}×`;
});
$('#wind-input').addEventListener('input', (event) => {
  engine.wind = Number(event.target.value);
  $('#wind-output').textContent = Math.abs(engine.wind) < 0.01 ? 'Штиль' : `${Math.abs(engine.wind).toFixed(2)} ${engine.wind < 0 ? '←' : '→'}`;
});
$('#heat-input').addEventListener('input', (event) => {
  engine.heatRate = Number(event.target.value);
  $('#heat-output').textContent = `${engine.heatRate.toFixed(2)}×`;
});
$('#ambient-input').addEventListener('input', (event) => {
  engine.ambientTemp = Number(event.target.value);
  $('#ambient-output').textContent = `${engine.ambientTemp} °C`;
});
$('#reactions-input').addEventListener('change', (event) => { engine.reactions = event.target.checked; });
$('#grid-input').addEventListener('change', (event) => { state.showGrid = event.target.checked; });

for (const preset of PRESETS) {
  const option = document.createElement('option');
  option.value = preset.id;
  option.textContent = preset.name;
  option.title = preset.description;
  $('#preset-select').append(option);
}
function loadScene(id, { record = true } = {}) {
  if (record) pushHistory();
  const preset = loadPreset(engine, id, customs);
  state.scene = preset.id;
  $('#preset-select').value = preset.id;
  $('#scene-title').textContent = preset.name;
  toast(`${preset.name} · ${preset.description}`);
}
$('#load-preset-button').addEventListener('click', () => loadScene($('#preset-select').value));
$('#resolution-select').addEventListener('change', (event) => {
  const [width, height] = event.target.value.split('x').map(Number);
  if (!window.confirm(`Змінити поле на ${width} × ${height}? Поточна сцена буде очищена.`)) {
    event.target.value = `${engine.width}x${engine.height}`;
    return;
  }
  pushHistory();
  engine.resize(width, height);
  $('#resolution-label').textContent = `${width} × ${height}`;
  $('#cell-count').textContent = numberFormat.format(engine.cellCount);
  loadScene(state.scene, { record: false });
  toast(`GPU-буфери перестворено · ${numberFormat.format(engine.cellCount)} клітинок`);
});

$('#capture-button').addEventListener('click', () => {
  engine.render({ time: performance.now() / 1000, viewMode: state.viewMode, showGrid: state.showGrid });
  canvas.toBlob((blob) => {
    if (!blob) { toast('Не вдалося створити знімок'); return; }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `element-${state.scene}-${engine.frame}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('PNG-знімок поля збережено');
  }, 'image/png');
});

let mediaRecorder = null;
let recordedChunks = [];

function updateRecordingButton() {
  const button = $('#record-button');
  button.classList.toggle('recording', state.recording);
  button.setAttribute('aria-pressed', String(state.recording));
  button.querySelector('span').textContent = state.recording ? 'Стоп' : 'Запис';
  button.title = state.recording ? 'Зупинити й завантажити WebM' : 'Записати WebM-відео поля';
}

function toggleRecording() {
  if (state.recording) {
    state.recording = false;
    if (mediaRecorder?.state !== 'inactive') mediaRecorder.stop();
    updateRecordingButton();
    return;
  }
  if (!globalThis.MediaRecorder || !canvas.captureStream) {
    toast('Цей браузер не підтримує запис WebM. PNG-знімки доступні.');
    return;
  }
  try {
    const stream = canvas.captureStream(60);
    const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
      .find((type) => MediaRecorder.isTypeSupported(type)) || '';
    recordedChunks = [];
    mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 6_000_000 } : undefined);
    mediaRecorder.addEventListener('dataavailable', (event) => {
      if (event.data.size) recordedChunks.push(event.data);
    });
    mediaRecorder.addEventListener('stop', () => {
      stream.getTracks().forEach((track) => track.stop());
      if (recordedChunks.length) {
        downloadBlob(new Blob(recordedChunks, { type: 'video/webm' }), `element-${state.scene}-${Date.now()}.webm`);
        toast('WebM-відео експерименту збережено');
      }
      state.recording = false;
      updateRecordingButton();
    });
    mediaRecorder.addEventListener('error', () => {
      state.recording = false;
      stream.getTracks().forEach((track) => track.stop());
      updateRecordingButton();
      toast('Запис перервано браузером');
    });
    mediaRecorder.start(250);
    state.recording = true;
    updateRecordingButton();
    toast('Запис поля розпочато · натисніть «Стоп», щоб зберегти');
  } catch (error) {
    toast(`Не вдалося почати запис: ${error.message}`);
  }
}
$('#record-button').addEventListener('click', toggleRecording);

function toggleFocus(force) {
  state.focus = typeof force === 'boolean' ? force : !state.focus;
  document.body.classList.toggle('focus-mode', state.focus);
  $('#focus-button').classList.toggle('active', state.focus);
  $('#focus-button').setAttribute('aria-pressed', String(state.focus));
  $('#focus-button').title = state.focus ? 'Вийти з фокус-режиму (X)' : 'Фокус-режим (X)';
  setTimeout(() => { engine.fitCanvas(); fitOverlay(); }, 80);
}
$('#focus-button').addEventListener('click', () => toggleFocus());

function openEditor(slot = -1) {
  if (slot < 0) slot = customs.findIndex((entry) => !entry.enabled);
  if (slot < 0) {
    toast('Усі 8 GPU-слотів зайняті. Відредагуйте або видаліть власний матеріал.');
    return;
  }
  const entry = customs[slot];
  $('#editor-id').value = slot;
  $('#editor-title').textContent = entry.enabled ? `Редагувати «${entry.name}»` : 'Новий матеріал';
  $('#editor-name').value = entry.enabled ? entry.name : '';
  $('#editor-symbol').value = entry.enabled ? entry.symbol : `C${slot + 1}`;
  $('#editor-color').value = entry.color;
  $('#editor-hex').value = entry.color;
  $('#editor-temp').value = entry.temp;
  $('#editor-density').value = entry.density;
  $('#editor-flammability').value = entry.flammability;
  $('#editor-conductivity').value = entry.conductivity;
  $('#editor-life').value = entry.life;
  const kind = $(`input[name="editor-kind"][value="${entry.kind}"]`);
  if (kind) kind.checked = true;
  $('#delete-material-button').hidden = !entry.enabled;
  $('#editor-slot').textContent = `СЛОТ GPU · ID ${CUSTOM_BASE + slot}`;
  $$('#editor-form input[type="range"]').forEach(setRangeFill);
  updateEditorPreview();
  $('#material-editor').showModal();
  setTimeout(() => $('#editor-name').focus(), 50);
}

function updateEditorPreview() {
  const color = $('#editor-color').value;
  const kind = $('input[name="editor-kind"]:checked')?.value || 'powder';
  $('#editor-preview').style.setProperty('--preview-color', color);
  $('#editor-preview-symbol').textContent = $('#editor-symbol').value || 'C?';
  $('#editor-preview-kind').textContent = KIND_LABELS[kind].toLocaleUpperCase('uk');
  $('#editor-temp-output').textContent = `${$('#editor-temp').value} °C`;
  $('#editor-density-output').textContent = Number($('#editor-density').value).toFixed(2);
  $('#editor-flammability-output').textContent = `${Math.round(Number($('#editor-flammability').value) * 100)}%`;
  $('#editor-conductivity-output').textContent = `${Math.round(Number($('#editor-conductivity').value) * 100)}%`;
  const life = Number($('#editor-life').value);
  $('#editor-life-output').textContent = life ? `${life} кроків · ${(life / 60).toFixed(1)} с` : 'Не обмежено';
}
$('#editor-form').addEventListener('input', (event) => {
  if (event.target.id === 'editor-hex' && /^#[0-9a-f]{6}$/i.test(event.target.value)) {
    $('#editor-color').value = event.target.value;
  }
  if (event.target.id === 'editor-color') $('#editor-hex').value = event.target.value;
  updateEditorPreview();
});
$('#new-material-button').addEventListener('click', () => openEditor());
$('#editor-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const slot = Number($('#editor-id').value);
  const entry = sanitizeCustom({
    enabled: true,
    name: $('#editor-name').value,
    symbol: $('#editor-symbol').value,
    color: $('#editor-hex').value,
    kind: $('input[name="editor-kind"]:checked').value,
    temp: $('#editor-temp').value,
    density: $('#editor-density').value,
    flammability: $('#editor-flammability').value,
    conductivity: $('#editor-conductivity').value,
    life: $('#editor-life').value,
  }, slot);
  pushHistory();
  customs[slot] = entry;
  engine.setCustoms(customs);
  const persisted = saveCustoms(customs);
  renderPalette($('#material-search').value);
  selectMaterial(entry.id);
  $('#material-editor').close();
  toast(persisted ? `«${entry.name}» збережено та передано в GPU` : `«${entry.name}» активний у цій вкладці; localStorage недоступний`);
});
$('#delete-material-button').addEventListener('click', () => {
  const slot = Number($('#editor-id').value);
  const entry = customs[slot];
  pushHistory();
  engine.removeMaterial(entry.id);
  customs[slot] = sanitizeCustom({ ...entry, enabled: false }, slot);
  saveCustoms(customs);
  if (state.selectedId === entry.id) selectMaterial(MAT.SAND);
  renderPalette($('#material-search').value);
  $('#material-editor').close();
  toast(`«${entry.name}» видалено з поля та бібліотеки`);
});

$$('[data-close]').forEach((button) => button.addEventListener('click', () => {
  document.getElementById(button.dataset.close)?.close();
}));
$('#help-button').addEventListener('click', () => $('#help-dialog').showModal());
for (const dialog of $$('dialog')) {
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
}

window.addEventListener('keydown', (event) => {
  const tag = event.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || $('dialog[open]')) return;
  if ((event.ctrlKey || event.metaKey) && event.code === 'KeyZ') {
    event.preventDefault();
    if (event.shiftKey) redo(); else undo();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.code === 'KeyY') {
    event.preventDefault(); redo(); return;
  }
  if (event.code === 'Space') { event.preventDefault(); setRunning(!state.running); return; }
  if (event.key === '/') { event.preventDefault(); $('#material-search').focus(); return; }
  if (event.key === '[') { setBrushSize(state.brushSize - 1); return; }
  if (event.key === ']') { setBrushSize(state.brushSize + 1); return; }
  const tools = { b: 'brush', l: 'line', r: 'rect', e: 'eraser', i: 'picker', t: 'heat', c: 'cool', g: 'blast' };
  const tool = tools[event.key.toLocaleLowerCase('uk')];
  if (tool) { setTool(tool); return; }
  if (event.key.toLocaleLowerCase('uk') === 'f') { setRunning(false); engine.step(); return; }
  if (event.key.toLocaleLowerCase('uk') === 'h') { setView(VIEW_MODES.HEAT); return; }
  if (event.key.toLocaleLowerCase('uk') === 'p') { setView(VIEW_MODES.PRESSURE); return; }
  if (event.key.toLocaleLowerCase('uk') === 'x') { toggleFocus(); return; }
  if (event.key === 'Escape') { if (state.focus) toggleFocus(false); setTool('brush'); }
  const entry = MATERIALS.find((material) => material.hotkey === event.key);
  if (entry) selectMaterial(entry.id);
});

canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  setRunning(false);
  $('#fatal-error').hidden = false;
  $('#fatal-message').textContent = 'WebGL-контекст втрачено. Закрийте ресурсоємні вкладки та перезапустіть лабораторію.';
});

const fpsHistory = Array(48).fill(60);
let previousTime = performance.now();
let fpsStart = previousTime;
let fpsFrames = 0;
let accumulator = 0;

function drawFpsGraph() {
  const graph = $('#fps-graph');
  const context = graph.getContext('2d');
  const width = graph.width;
  const height = graph.height;
  context.clearRect(0, 0, width, height);
  const gradient = context.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#79e3bd55');
  gradient.addColorStop(1, '#79e3bd00');
  context.beginPath();
  fpsHistory.forEach((fps, index) => {
    const x = index / (fpsHistory.length - 1) * width;
    const y = height - Math.min(1, fps / 65) * (height - 3);
    if (index === 0) context.moveTo(x, y); else context.lineTo(x, y);
  });
  context.strokeStyle = '#65c7a6';
  context.lineWidth = 1.2;
  context.stroke();
  context.lineTo(width, height); context.lineTo(0, height); context.closePath();
  context.fillStyle = gradient; context.fill();
}

function animate(now) {
  const elapsed = Math.min(100, now - previousTime);
  previousTime = now;
  let steps = 0;
  if (state.running) {
    accumulator += elapsed / (1000 / 60) * state.speed;
    steps = Math.min(4, Math.floor(accumulator));
    accumulator = Math.min(1, accumulator - steps);
    for (let index = 0; index < steps; index += 1) engine.step();
  } else {
    accumulator = 0;
  }
  engine.render({ time: now / 1000, viewMode: state.viewMode, showGrid: state.showGrid });
  drawOverlay();

  fpsFrames += 1;
  if (now - fpsStart >= 500) {
    const fps = Math.round(fpsFrames * 1000 / (now - fpsStart));
    fpsHistory.push(fps);
    fpsHistory.shift();
    $('#fps-value').innerHTML = `${fps} <small>FPS</small>`;
    $('#frame-value').textContent = numberFormat.format(engine.frame);
    $('#steps-value').textContent = state.running ? `${steps || state.speed} кроки / кадр` : 'симуляцію зупинено';
    drawFpsGraph();
    fpsFrames = 0;
    fpsStart = now;
  }
  requestAnimationFrame(animate);
}

renderPalette();
updateSelectedCard();
setBrushSize(state.brushSize);
engine.fitCanvas();
fitOverlay();
loadPreset(engine, state.scene, customs);
$('#cell-count').textContent = numberFormat.format(engine.cellCount);
$('#footer-status').title = `GPU renderer: ${engine.renderer}`;
requestAnimationFrame(animate);

// Deliberate diagnostics hook: browser tests and curious users can inspect the
// exact bytes without adding per-frame readback to the production loop.
window.__ELEMENT__ = {
  ready: true,
  engine,
  get customs() { return customs; },
  get state() { return state; },
  pause: () => setRunning(false),
  resume: () => setRunning(true),
  step: () => engine.step(),
  selectMaterial,
  setTool,
  loadScene,
  openEditor,
  undo,
  redo,
  toggleFocus,
  toggleRecording,
  captureScene,
  encodeScene,
};
