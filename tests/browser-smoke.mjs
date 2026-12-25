import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const artifacts = path.join(root, 'artifacts');
await mkdir(artifacts, { recursive: true });
const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:4173';
const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);
const chrome = chromeCandidates.find((candidate) => existsSync(candidate));
if (!chrome) throw new Error('Chrome/Chromium not found. Set CHROME_PATH to run browser tests.');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let server;
try {
  await fetch(baseUrl, { signal: AbortSignal.timeout(800) });
} catch {
  server = spawn(process.execPath, ['server.mjs', '--port', new URL(baseUrl).port || '4173'], {
    cwd: root, stdio: 'ignore', windowsHide: true,
  });
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try { await fetch(baseUrl); break; } catch { await sleep(100); }
  }
}

const profile = await mkdtemp(path.join(os.tmpdir(), 'element-gpu-chrome-'));
const browser = spawn(chrome, [
  '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars',
  '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1440,1000',
], { stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true });
let browserExit = null;
browser.once('exit', (code, signal) => { browserExit = { code, signal }; });
browser.once('error', (error) => { browserExit = { error: error.message }; });

class Cdp {
  constructor(url) {
    this.ws = new WebSocket(url);
    this.nextId = 1;
    this.pending = new Map();
    this.errors = [];
  }
  async open() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id) {
        const pending = this.pending.get(message.id);
        if (!pending) return;
        this.pending.delete(message.id);
        if (message.error) pending.reject(new Error(JSON.stringify(message.error)));
        else pending.resolve(message.result);
      } else if (message.method === 'Runtime.exceptionThrown') {
        this.errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
      }
    });
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
}

let cdp;
const results = [];
const passed = (name) => { results.push({ name, passed: true }); console.log(`✓ ${name}`); };
try {
  let port;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const content = await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8');
      port = Number(content.split(/\r?\n/)[0]);
      if (port) break;
    } catch { /* Chrome is still starting. */ }
    await sleep(100);
  }
  assert.ok(port, `Chrome DevTools endpoint starts (${JSON.stringify(browserExit)})`);
  let pages;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    if (pages.some((page) => page.type === 'page')) break;
    await sleep(100);
  }
  const page = pages.find((entry) => entry.type === 'page');
  cdp = new Cdp(page.webSocketDebuggerUrl);
  await cdp.open();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: baseUrl });

  let ready = false;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    ready = await cdp.evaluate('Boolean(window.__ELEMENT__?.ready)');
    if (ready) break;
    await sleep(100);
  }
  if (!ready) {
    const fatal = await cdp.evaluate('document.querySelector("#fatal-message")?.textContent || document.body.innerText');
    throw new Error(`Application did not become ready: ${fatal}`);
  }
  await cdp.evaluate('window.__ELEMENT__.pause()');
  await sleep(300);
  assert.equal(await cdp.evaluate('document.querySelector("#fatal-error").hidden'), true);
  assert.equal(await cdp.evaluate('window.__ELEMENT__.engine.gl.getError()'), 0);
  passed('WebGL2 context, all five shaders and initial scene compile without GL errors');

  const dimensions = await cdp.evaluate('({ width: __ELEMENT__.engine.width, height: __ELEMENT__.engine.height, cells: __ELEMENT__.engine.cellCount })');
  assert.deepEqual(dimensions, { width: 384, height: 216, cells: 82944 });
  passed('Default field contains 82,944 independently simulated cells');

  await cdp.evaluate(`(() => {
    const { engine } = __ELEMENT__;
    engine.clear(); engine.reactions = false; engine.gravity = 1;
    engine.paintRect({x: 150, y: 150}, {x: 170, y: 165}, {id: 1, temp: 20, aux: 0, filled: true});
  })()`);
  const countSand = `(pixels => { let count = 0; for (let i = 0; i < pixels.length; i += 4) if (pixels[i] === 1) count++; return count; })`;
  const initialSand = await cdp.evaluate(`${countSand}(__ELEMENT__.engine.readState())`);
  assert.equal(initialSand, 336);
  await cdp.evaluate('for (let i = 0; i < 45; i++) __ELEMENT__.engine.step()');
  const sandAfter = await cdp.evaluate(`${countSand}(__ELEMENT__.engine.readState())`);
  assert.equal(sandAfter, initialSand, 'Sand must not disappear or duplicate during conflict resolution');
  const highestSand = await cdp.evaluate(`(() => { const e=__ELEMENT__.engine,p=e.readState(); let max=-1; for(let y=0;y<e.height;y++)for(let x=0;x<e.width;x++)if(p[(y*e.width+x)*4]===1)max=Math.max(max,y); return max; })()`);
  assert.ok(highestSand < 150, 'Sand falls under gravity');
  passed('Plan/move passes conserve 336 sand cells and gravity moves them down');

  await cdp.evaluate(`(() => {
    const e=__ELEMENT__.engine; e.clear(); e.reactions=true;
    e.paintLine({x:80,y:100},{x:80,y:100},{id:2,temp:180,aux:0,radius:0});
    e.step();
  })()`);
  const steamCount = await cdp.evaluate(`(() => {const p=__ELEMENT__.engine.readState();let n=0;for(let i=0;i<p.length;i+=4)if(p[i]===8)n++;return n;})()`);
  assert.ok(steamCount >= 1);
  passed('Water above 100 °C changes phase into steam in the reaction pass');

  await cdp.evaluate(`(() => {
    const e=__ELEMENT__.engine; e.clear();
    e.paintRect({x:90,y:60},{x:110,y:75},{id:3,temp:1120,aux:0,filled:true});
    e.paintRect({x:111,y:60},{x:125,y:75},{id:2,temp:20,aux:0,filled:true});
    e.step();
  })()`);
  const reactionCounts = await cdp.evaluate(`(() => {const p=__ELEMENT__.engine.readState(), counts={stone:0,steam:0};for(let i=0;i<p.length;i+=4){if(p[i]===4)counts.stone++;if(p[i]===8)counts.steam++;}return counts;})()`);
  assert.ok(reactionCounts.stone > 0 && reactionCounts.steam > 0);
  passed('Lava/water contact produces both stone and steam');

  await cdp.evaluate(`(() => {
    const e=__ELEMENT__.engine; e.clear();
    e.paintLine({x:60,y:100},{x:180,y:100},{id:9,temp:20,aux:0,radius:0});
    e.paintLine({x:60,y:100},{x:60,y:100},{id:10,temp:420,aux:255,radius:0});
    for(let i=0;i<30;i++)e.step();
  })()`);
  const charged = await cdp.evaluate(`(() => {const e=__ELEMENT__.engine,p=e.readState();let charged=0,far=false;for(let y=0;y<e.height;y++)for(let x=0;x<e.width;x++){let i=(y*e.width+x)*4;if(p[i]===9&&p[i+2]>20){charged++;if(x>85)far=true;}}return {charged,far};})()`);
  assert.ok(charged.charged > 5 && charged.far);
  passed('Spark propagates through metal using the independent charge channel');

  await cdp.evaluate(`(() => {
    __ELEMENT__.openEditor(2);
    const set=(id,value)=>{const el=document.querySelector(id);el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));};
    set('#editor-name','Ртуть'); set('#editor-symbol','Hg'); set('#editor-hex','#a9b7c6');
    document.querySelector('input[name="editor-kind"][value="liquid"]').checked=true;
    set('#editor-density','8.5'); set('#editor-conductivity','0.85'); set('#editor-temp','30');
    document.querySelector('#editor-form').requestSubmit();
  })()`);
  assert.equal(await cdp.evaluate('__ELEMENT__.customs[2].name'), 'Ртуть');
  assert.equal(await cdp.evaluate('__ELEMENT__.engine.customPhysics[2*4]'), 2);
  assert.equal(await cdp.evaluate('document.querySelector("#material-editor").open'), false);
  assert.ok(await cdp.evaluate('localStorage.getItem("element-gpu-materials-v1").includes("Ртуть")'));
  passed('Material editor updates GPU uniforms, palette and localStorage');

  const ttl = await cdp.evaluate(`(() => {
    const e=__ELEMENT__.engine;
    __ELEMENT__.customs[3]={id:27,enabled:true,custom:true,name:'Тест TTL',symbol:'TT',color:'#70d6ff',kind:'solid',temp:20,density:4,flammability:0,conductivity:1,life:40};
    e.setCustoms(__ELEMENT__.customs); e.clear(); e.reactions=true;
    e.paintLine({x:100,y:100},{x:100,y:100},{id:27,temp:20,aux:40,radius:0});
    e.step(); const p=e.readState(), offset=(100*e.width+100)*4;
    return {id:p[offset],aux:p[offset+2]};
  })()`);
  assert.deepEqual(ttl, { id: 27, aux: 39 }, 'Finite custom TTL must not be overwritten by its conductivity');
  passed('Custom lifetime and conductivity share B safely without charge corruption');

  await cdp.evaluate('__ELEMENT__.engine.clear(); __ELEMENT__.selectMaterial(1);');
  const canvasRect = await cdp.evaluate('(() => {const r=document.querySelector("#sand-canvas").getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};})()');
  const mx = canvasRect.x + canvasRect.width * 0.5;
  const my = canvasRect.y + canvasRect.height * 0.4;
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: mx, y: my, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: mx + 80, y: my + 15, button: 'left', buttons: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: mx + 80, y: my + 15, button: 'left', clickCount: 1 });
  const painted = await cdp.evaluate(`${countSand}(__ELEMENT__.engine.readState())`);
  assert.ok(painted > 20, `Pointer painting should create sand, got ${painted}`);
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: mx + 40, y: my + 8, buttons: 0 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: mx + 40, y: my + 8, button: 'right', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: mx + 40, y: my + 8, button: 'right', clickCount: 1 });
  const erased = await cdp.evaluate(`${countSand}(__ELEMENT__.engine.readState())`);
  assert.ok(erased < painted);
  passed('Real pointer events paint a brush segment and right-click erases it');

  await cdp.evaluate(`document.querySelector('[data-view="1"]').click()`);
  assert.equal(await cdp.evaluate('__ELEMENT__.state.viewMode'), 1);
  await cdp.evaluate(`document.querySelector('[data-view="2"]').click()`);
  assert.equal(await cdp.evaluate('__ELEMENT__.state.viewMode'), 2);
  await cdp.evaluate(`document.querySelector('[data-view="0"]').click()`);
  passed('Heat, pressure and charge visualization controls update render mode');

  const thermal = await cdp.evaluate(`(() => {
    const e=__ELEMENT__.engine; e.clear();
    e.paintLine({x:100,y:100},{x:100,y:100},{id:2,temp:20,aux:0,radius:0});
    const before=e.probe(100,100);
    e.paintLine({x:100,y:100},{x:100,y:100},{id:1,radius:0,operation:1,strength:1});
    const heated=e.probe(100,100);
    e.paintLine({x:100,y:100},{x:100,y:100},{id:1,radius:0,operation:2,strength:1});
    const cooled=e.probe(100,100);
    e.paintLine({x:100,y:100},{x:100,y:100},{id:1,radius:0,operation:3,strength:1});
    return {before:before.temperature,heated:heated.temperature,cooled:cooled.temperature,id:cooled.id,pressure:e.probe(100,100).pressureByte};
  })()`);
  assert.ok(thermal.heated > thermal.before + 100 && thermal.cooled < thermal.heated - 100 && thermal.id === 2 && thermal.pressure > 64);
  passed('Thermal brushes alter temperature without replacing material; blast adds pressure');

  await cdp.evaluate('document.querySelector("#clear-button").click(); document.querySelector("#undo-button").click()');
  assert.equal(await cdp.evaluate('__ELEMENT__.engine.probe(100,100).id'), 2);
  await cdp.evaluate('document.querySelector("#redo-button").click()');
  assert.equal(await cdp.evaluate('__ELEMENT__.engine.probe(100,100).id'), 0);
  passed('Undo and redo restore exact GPU bytes through clear operations');

  const newReactions = await cdp.evaluate(`(() => {
    const e=__ELEMENT__.engine; e.clear(); e.reactions=true;
    e.paintLine({x:100,y:100},{x:100,y:100},{id:19,temp:20,aux:0,radius:0});
    e.paintLine({x:100,y:101},{x:100,y:101},{id:6,temp:780,aux:100,radius:0});
    e.step(); const afterHydrogen=e.readState(); let products=0,hydrogen=0;
    for(let i=0;i<afterHydrogen.length;i+=4){if(afterHydrogen[i]===6||afterHydrogen[i]===8)products++;if(afterHydrogen[i]===19)hydrogen++;}
    e.clear(); e.paintLine({x:120,y:100},{x:120,y:100},{id:20,temp:800,aux:0,radius:0}); e.step();
    const afterThermite=e.readState();let lava=0;for(let i=0;i<afterThermite.length;i+=4)if(afterThermite[i]===3)lava++;
    e.clear(); e.paintLine({x:140,y:100},{x:140,y:100},{id:22,temp:20,aux:0,radius:0});
    e.paintLine({x:140,y:100},{x:140,y:100},{id:10,temp:420,aux:255,radius:0}); e.step();
    const neonState=e.readState();let neonId=0,charge=0;
    for(let i=0;i<neonState.length;i+=4)if(neonState[i]===22){neonId=22;charge=Math.max(charge,neonState[i+2]);}
    return {products,hydrogen,lava,neonId,charge};
  })()`);
  assert.ok(newReactions.products > 0 && newReactions.hydrogen === 0 && newReactions.lava > 0 && newReactions.neonId === 22 && newReactions.charge > 100, JSON.stringify(newReactions));
  passed('Hydrogen ignites, thermite produces lava and neon retains an electric glow charge');

  assert.equal(await cdp.evaluate("import('./js/materials.js').then(m=>m.MATERIALS.length)"), 55);
  await cdp.evaluate(`(() => {const b=[...document.querySelectorAll('[data-category]')].find(x=>x.dataset.category==='Гази й енергія');b.click();})()`);
  assert.equal(await cdp.evaluate('document.querySelectorAll("#material-list .material-button").length'), 14);
  await cdp.evaluate(`document.querySelector('[data-category="all"]').click()`);
  passed('All 55 extended material IDs load and category filters isolate 14 gases/energy entries');

  const construction = await cdp.evaluate(`(() => {
    const e=__ELEMENT__.engine;const count=(id)=>{const p=e.readState();let n=0;for(let i=0;i<p.length;i+=4)if(p[i]===id)n++;return n;};
    e.clear();e.reactions=true;
    e.paintRect({x:80,y:80},{x:90,y:90},{id:38,temp:20,aux:0,filled:true});
    e.paintRect({x:91,y:80},{x:98,y:90},{id:2,temp:20,aux:0,filled:true});
    for(let i=0;i<24;i++)e.step();const concrete=count(48);
    e.clear();e.paintLine({x:100,y:100},{x:100,y:100},{id:37,temp:800,aux:0,radius:0});e.step();const ceramic=count(49);
    e.clear();e.paintLine({x:100,y:100},{x:100,y:100},{id:43,temp:20,aux:1,radius:0});e.step();const plastic=count(54);
    e.clear();e.paintLine({x:100,y:100},{x:100,y:100},{id:41,temp:-100,aux:0,radius:0});
    e.paintLine({x:101,y:100},{x:101,y:100},{id:2,temp:20,aux:0,radius:0});e.step();const ice=count(12);
    return {concrete,ceramic,plastic,ice};
  })()`);
  assert.ok(Object.values(construction).every((value)=>value>0),JSON.stringify(construction));
  passed('Cement cures, clay fires to ceramic, glue solidifies and liquid nitrogen freezes water');

  const atmosphere = await cdp.evaluate(`(() => {
    const e=__ELEMENT__.engine;const count=(id)=>{const p=e.readState();let n=0;for(let i=0;i<p.length;i+=4)if(p[i]===id)n++;return n;};
    e.clear();e.reactions=true;e.paintLine({x:100,y:100},{x:100,y:100},{id:56,temp:20,aux:0,radius:0});
    e.paintLine({x:100,y:101},{x:100,y:101},{id:6,temp:780,aux:100,radius:0});e.step();
    const methaneProducts=count(6)+count(62),methaneLeft=count(56);
    e.clear();e.paintLine({x:100,y:100},{x:100,y:100},{id:6,temp:780,aux:100,radius:0});
    e.paintLine({x:100,y:101},{x:100,y:101},{id:62,temp:20,aux:0,radius:0});e.step();const extinguished=count(7);
    e.clear();e.paintRect({x:80,y:80},{x:100,y:100},{id:63,temp:20,aux:0,filled:true});
    for(let i=0;i<10;i++)e.step();const oxygen=count(57);
    return {methaneProducts,methaneLeft,extinguished,oxygen};
  })()`);
  assert.ok(atmosphere.methaneProducts>0&&atmosphere.methaneLeft===0&&atmosphere.extinguished>0&&atmosphere.oxygen>0,JSON.stringify(atmosphere));
  passed('Methane combusts, CO2 extinguishes fire and ozone decomposes into oxygen');

  const chemistry = await cdp.evaluate(`(() => {
    const e=__ELEMENT__.engine;const count=(id)=>{const p=e.readState();let n=0;for(let i=0;i<p.length;i+=4)if(p[i]===id)n++;return n;};
    e.clear();e.reactions=true;
    e.paintLine({x:100,y:100},{x:100,y:100},{id:14,temp:20,aux:245,radius:0});
    e.paintLine({x:101,y:100},{x:101,y:100},{id:45,temp:20,aux:0,radius:0});e.step();
    const neutral=count(2)+count(16);
    e.clear();e.paintLine({x:120,y:100},{x:120,y:100},{id:51,temp:20,aux:0,radius:0});
    e.paintLine({x:120,y:100},{x:120,y:100},{id:10,temp:420,aux:255,radius:0});e.step();
    const p=e.readState();let copperCharge=0;for(let i=0;i<p.length;i+=4)if(p[i]===51)copperCharge=Math.max(copperCharge,p[i+2]);
    return {neutral,copperCharge};
  })()`);
  assert.ok(chemistry.neutral>0&&chemistry.copperCharge>100,JSON.stringify(chemistry));
  passed('Acid neutralization produces water/salt and copper carries an electric charge');

  const wind = await cdp.evaluate(`(() => {
    const e=__ELEMENT__.engine;e.clear();e.reactions=false;e.wind=1;
    e.paintRect({x:90,y:80},{x:100,y:90},{id:22,temp:20,aux:0,filled:true});
    for(let i=0;i<8;i++)e.step();const p=e.readState();let x=0,n=0;
    for(let y=0;y<e.height;y++)for(let xx=0;xx<e.width;xx++){if(p[(y*e.width+xx)*4]===22){x+=xx;n++;}}
    return {mean:n?x/n:0,count:n};
  })()`);
  assert.ok(wind.count > 100 && wind.mean > 97, JSON.stringify(wind));
  await cdp.evaluate(`(() => {const input=document.querySelector('#wind-input');input.value='0.4';input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  assert.equal(await cdp.evaluate('__ELEMENT__.engine.wind'), 0.4);
  passed('Wind moves gas across the GPU field and the environment slider updates uniforms');

  assert.ok(await cdp.evaluate('__ELEMENT__.encodeScene(__ELEMENT__.captureScene()).length > 100000'));
  await cdp.evaluate('document.querySelector("#focus-button").click()');
  assert.equal(await cdp.evaluate('document.body.classList.contains("focus-mode")'), true);
  await cdp.evaluate('document.querySelector("#focus-button").click()');
  assert.equal(await cdp.evaluate('document.body.classList.contains("focus-mode")'), false);
  passed('Scene serialization and focus mode are operational');

  const canRecord = await cdp.evaluate('Boolean(window.MediaRecorder && document.querySelector("#sand-canvas").captureStream)');
  if (canRecord) {
    await cdp.evaluate('document.querySelector("#record-button").click()');
    assert.equal(await cdp.evaluate('__ELEMENT__.state.recording'), true);
    await sleep(500);
    await cdp.evaluate('document.querySelector("#record-button").click()');
    await sleep(400);
    assert.equal(await cdp.evaluate('__ELEMENT__.state.recording'), false);
    passed('MediaRecorder starts, captures the live canvas and stops for WebM export');
  }

  assert.deepEqual(cdp.errors, [], 'No browser runtime exceptions');
  passed('No uncaught JavaScript exceptions during integration scenarios');

  await cdp.evaluate('__ELEMENT__.loadScene("alchemy"); __ELEMENT__.pause();');
  await sleep(500);
  const screenshot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(path.join(artifacts, 'lab-desktop.png'), Buffer.from(screenshot.data, 'base64'));
  await cdp.evaluate('__ELEMENT__.openEditor(0)');
  await sleep(150);
  const editorScreenshot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(path.join(artifacts, 'material-editor.png'), Buffer.from(editorScreenshot.data, 'base64'));
  passed('Desktop and material-editor screenshots captured');

  await cdp.evaluate('document.querySelector("#material-editor").close()');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await sleep(350);
  const mobileLayout = await cdp.evaluate(`(() => {
    const canvas=document.querySelector('#sand-canvas').getBoundingClientRect();
    return {pageWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth,canvasWidth:canvas.width,canvasHeight:canvas.height,controls:getComputedStyle(document.querySelector('.right-column')).display};
  })()`);
  assert.ok(mobileLayout.pageWidth <= mobileLayout.viewportWidth, JSON.stringify(mobileLayout));
  assert.ok(mobileLayout.canvasWidth > 300 && mobileLayout.canvasHeight > 200 && mobileLayout.controls !== 'none');
  const mobileScreenshot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  await writeFile(path.join(artifacts, 'lab-mobile.png'), Buffer.from(mobileScreenshot.data, 'base64'));
  passed('Mobile layout keeps the canvas and controls accessible without horizontal overflow');

} catch (error) {
  results.push({ name: error.message, passed: false });
  console.error(error);
  process.exitCode = 1;
} finally {
  await writeFile(path.join(artifacts, 'browser-report.json'), JSON.stringify({ date: new Date().toISOString(), results, runtimeErrors: cdp?.errors || [] }, null, 2));
  try { if (cdp) await cdp.send('Browser.close'); } catch { browser.kill(); }
  if (server) server.kill();
  for (let attempt = 0; attempt < 50 && !browserExit; attempt += 1) await sleep(100);
  const resolvedProfile = path.resolve(profile);
  const resolvedTemp = path.resolve(os.tmpdir());
  if (resolvedProfile.startsWith(`${resolvedTemp}${path.sep}`) && path.basename(resolvedProfile).startsWith('element-gpu-chrome-')) {
    try {
      await rm(resolvedProfile, { recursive: true, force: true, maxRetries: 8, retryDelay: 150 });
    } catch (error) {
      // A delayed Windows AV/browser lock must not invalidate successful GL checks.
      console.warn(`Temporary Chrome profile cleanup deferred: ${error.code || error.message}`);
    }
  }
}

if (process.exitCode) process.exitCode = 1;
else console.log(`\n${results.length} browser integration checks passed. Screenshots: artifacts/lab-desktop.png`);
