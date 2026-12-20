const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const readSource = (name) => fs.readFileSync(path.join(root, name), 'utf8');

class FakeElement {
  constructor(id = '', dataset = {}) {
    this.id = id;
    this.dataset = { ...dataset };
    this.listeners = new Map();
    this.attributes = new Map();
    this.classes = new Set();
    this.classList = {
      add: (...values) => values.forEach((v) => this.classes.add(v)),
      remove: (...values) => values.forEach((v) => this.classes.delete(v)),
      toggle: (value, force) => {
        const enabled = force === undefined ? !this.classes.has(value) : Boolean(force);
        enabled ? this.classes.add(value) : this.classes.delete(value);
        return enabled;
      },
      contains: (value) => this.classes.has(value),
    };
    this.hidden = false;
    this.disabled = false;
    this.textContent = '';
    this.value = '';
    this.href = '';
    this.children = [];
  }
  addEventListener(type, callback) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(callback);
  }
  dispatch(type, fields = {}) {
    const event = { type, target: this, preventDefault() { this.defaultPrevented = true; }, ...fields };
    for (const callback of this.listeners.get(type) || []) callback(event);
    return event;
  }
  setAttribute(name, value) { this.attributes.set(name, String(value)); }
  getAttribute(name) { return this.attributes.get(name) ?? null; }
  append(...items) { this.children.push(...items); }
  replaceChildren(...items) { this.children = [...items]; }
  querySelector(selector) {
    if (selector === 'button') return this.children.find((item) => item.tagName === 'BUTTON') || null;
    return null;
  }
  focus() { this.focused = true; }
  closest() { return null; }
  setPointerCapture() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: 240, height: 240 }; }
  click() { return this.dispatch('click'); }
}

class FakeCustomEvent {
  constructor(type, init = {}) { this.type = type; this.detail = init.detail; }
}

function createEnvironment({ webgl = true, mobile = true } = {}) {
  const ids = [
    'webglGlobe', 'globeShell', 'globePause', 'globeReset', 'globeTooltip',
    'globeTooltipRegion', 'globeTooltipTitle', 'globeTooltipText', 'globeTooltipLink',
    'globeFps', 'globeTooltipClose', 'poiSearch', 'poiSuggestions', 'globeSound',
  ];
  const elements = Object.fromEntries(ids.map((id) => [id, new FakeElement(id)]));
  const poiFilters = ['all', 'books', 'articles', 'tools', 'prompts'].map((poiFilter) => new FakeElement('', { poiFilter }));
  const layers = ['network', 'nodes', 'flows'].map((globeLayer) => new FakeElement('', { globeLayer }));
  const documentListeners = new Map();
  const windowListeners = new Map();
  const raf = new Map();
  let nextRaf = 1;
  let drawCalls = 0;

  const gl = {
    VERTEX_SHADER: 1, FRAGMENT_SHADER: 2, COMPILE_STATUS: 3, LINK_STATUS: 4,
    ARRAY_BUFFER: 5, STATIC_DRAW: 6, FLOAT: 7, TRIANGLE_STRIP: 8, COLOR_BUFFER_BIT: 9,
    createShader: () => ({}), shaderSource() {}, compileShader() {}, getShaderParameter: () => true,
    getShaderInfoLog: () => '', deleteShader() {}, createProgram: () => ({}), attachShader() {},
    linkProgram() {}, getProgramParameter: () => true, createBuffer: () => ({}), bindBuffer() {},
    bufferData() {}, useProgram() {}, getAttribLocation: () => 0, enableVertexAttribArray() {},
    vertexAttribPointer() {}, getUniformLocation: () => ({}), viewport() {}, clearColor() {},
    clear() {}, uniform2f() {}, uniform1f() {}, drawArrays() { drawCalls += 1; },
  };
  const canvas = elements.webglGlobe;
  canvas.getContext = () => webgl ? gl : null;
  const shell = elements.globeShell;

  const document = {
    hidden: false,
    getElementById: (id) => elements[id] || null,
    querySelectorAll(selector) {
      if (selector === '[data-poi-filter]') return poiFilters;
      if (selector === '[data-globe-layer]') return layers;
      return [];
    },
    createElement(tagName) { const element = new FakeElement(); element.tagName = tagName.toUpperCase(); return element; },
    addEventListener(type, callback) {
      if (!documentListeners.has(type)) documentListeners.set(type, []);
      documentListeners.get(type).push(callback);
    },
    dispatch(type, fields = {}) {
      const event = { type, target: fields.target || new FakeElement(), ...fields };
      for (const callback of documentListeners.get(type) || []) callback(event);
    },
  };
  const window = {
    devicePixelRatio: 3,
    matchMedia(query) { return { matches: query.includes('max-width') ? mobile : false, addEventListener() {} }; },
    addEventListener(type, callback) {
      if (!windowListeners.has(type)) windowListeners.set(type, []);
      windowListeners.get(type).push(callback);
    },
    dispatchEvent(event) { for (const callback of windowListeners.get(event.type) || []) callback(event); return true; },
  };
  class IntersectionObserver {
    constructor(callback) { this.callback = callback; }
    observe() { this.callback([{ isIntersecting: true }]); }
    disconnect() {}
  }
  class ResizeObserver { constructor(callback) { this.callback = callback; } observe() {} disconnect() {} }
  const context = {
    document, window, navigator: { hardwareConcurrency: 4 }, performance: { now: () => 0 },
    ResizeObserver, IntersectionObserver, CustomEvent: FakeCustomEvent, Float32Array,
    Math, console: { warn() {} },
    requestAnimationFrame(callback) { const id = nextRaf++; raf.set(id, callback); return id; },
    cancelAnimationFrame(id) { raf.delete(id); },
    setTimeout,
  };
  function runRaf(timestamp) {
    const [id, callback] = raf.entries().next().value || [];
    if (!callback) return false;
    raf.delete(id);
    callback(timestamp);
    return true;
  }
  return { context, document, window, elements, poiFilters, layers, shell, raf, runRaf, get drawCalls() { return drawCalls; } };
}

function runScript(env, file) { vm.runInNewContext(readSource(file), env.context, { filename: file }); }

// The project is intentionally dependency-free; run with: node --test tests/hologram.test.cjs

test('WebGL failure activates the accessible CSS fallback', () => {
  const env = createEnvironment({ webgl: false });
  runScript(env, 'hologram.js');
  assert.equal(env.shell.classList.contains('is-fallback'), true);
});

test('mobile canvas backing resolution is capped at 1.25 device pixels', () => {
  const env = createEnvironment({ mobile: true });
  runScript(env, 'hologram.js');
  assert.equal(env.elements.webglGlobe.width, 300);
  assert.equal(env.elements.webglGlobe.height, 300);
});

test('choosing a visualization layer updates active state and shell dataset', () => {
  const env = createEnvironment();
  runScript(env, 'hologram.js');
  env.layers[2].click();
  assert.equal(env.shell.dataset.globeLayer, 'flows');
  assert.equal(env.layers[2].getAttribute('aria-pressed'), 'true');
  assert.equal(env.layers[0].getAttribute('aria-pressed'), 'false');
});

test('POI filter buttons maintain a single accessible active selection', () => {
  const env = createEnvironment();
  runScript(env, 'hologram.js');
  env.poiFilters[3].click();
  assert.deepEqual(env.poiFilters.map((button) => button.getAttribute('aria-pressed')), ['false', 'false', 'false', 'true', 'false']);
  assert.equal(env.poiFilters[3].classList.contains('is-active'), true);
  assert.equal(env.elements.globeTooltip.hidden, true);
});

test('search selection opens the matching point tooltip and emits its category', () => {
  const env = createEnvironment();
  let selectedCategory = null;
  env.window.addEventListener('holo:point-selected', (event) => { selectedCategory = event.detail.category; });
  runScript(env, 'hologram.js');
  env.window.dispatchEvent(new FakeCustomEvent('holo:search-poi', { detail: { category: 'books' } }));
  assert.equal(env.elements.globeTooltip.hidden, false);
  assert.equal(env.elements.globeTooltipTitle.textContent, 'Книги и аудиогиды');
  assert.equal(env.elements.globeTooltipLink.href, 'books.html');
  assert.equal(selectedCategory, 'books');
  assert.equal(env.poiFilters[0].getAttribute('aria-pressed'), 'true');
});

test('autocomplete returns matching suggestions and choosing one emits the search event', () => {
  const env = createEnvironment();
  let category = null;
  env.window.addEventListener('holo:search-poi', (event) => { category = event.detail.category; });
  runScript(env, 'hologram-extras.js');
  const search = env.elements.poiSearch;
  const list = env.elements.poiSuggestions;
  search.value = 'карта';
  search.dispatch('input');
  assert.equal(list.hidden, false);
  assert.equal(list.children.length, 1);
  assert.equal(list.children[0].children[0].textContent, 'Карта нейросетей');
  list.children[0].click();
  assert.equal(category, 'tools');
  assert.equal(search.value, 'Карта нейросетей');
  assert.equal(list.hidden, true);
});

test('sound control degrades safely when Web Audio is unavailable', async () => {
  const env = createEnvironment();
  runScript(env, 'hologram-extras.js');
  const button = env.elements.globeSound;
  await button.click();
  assert.equal(button.disabled, true);
  assert.equal(button.textContent, 'Звук недоступен');
});

test('WebGL script contains the render-loop visibility and reduced-motion safeguards', () => {
  const source = readSource('hologram.js');
  assert.match(source, /document\.addEventListener\('visibilitychange'/);
  assert.match(source, /new IntersectionObserver/);
  assert.match(source, /prefers-reduced-motion: reduce/);
  assert.match(source, /mobile \? 1000 \/ 30/);
});

test('mobile frame limiter issues about 30 WebGL draws per second under 60Hz callbacks', () => {
  const env = createEnvironment({ mobile: true });
  runScript(env, 'hologram.js');
  let rafCallbacks = 0;
  for (let frameNumber = 1; frameNumber <= 62; frameNumber += 1) {
    if (env.runRaf(frameNumber * 1000 / 60)) rafCallbacks += 1;
  }
  assert.ok(rafCallbacks >= 60, `expected many simulated RAF callbacks, got ${rafCallbacks}`);
  assert.ok(env.drawCalls >= 29 && env.drawCalls <= 31, `expected ~30 rendered frames, got ${env.drawCalls}`);
  assert.ok(env.drawCalls <= rafCallbacks / 2, 'frame limiter should drop at least half the simulated callbacks');
});

test('FPS indicator reports the WebGL draw rate after its sampling window', () => {
  const env = createEnvironment({ mobile: true });
  runScript(env, 'hologram.js');
  for (let frameNumber = 1; frameNumber <= 62; frameNumber += 1) env.runRaf(frameNumber * 1000 / 60);
  assert.match(env.elements.globeFps.textContent, /^FPS \d+$/);
  const displayedFps = Number(env.elements.globeFps.textContent.slice(4));
  assert.ok(displayedFps >= 28 && displayedFps <= 31, `unexpected simulated mobile FPS: ${displayedFps}`);
});

test('render loop stops while the tab is hidden and resumes when visible', () => {
  const env = createEnvironment({ mobile: true });
  runScript(env, 'hologram.js');
  env.document.hidden = true;
  env.document.dispatch('visibilitychange');
  assert.equal(env.raf.size, 0, 'hidden tab should cancel the queued animation frame');
  assert.equal(env.runRaf(40), false);
  assert.equal(env.drawCalls, 0, 'hidden tab should not draw');

  env.document.hidden = false;
  env.document.dispatch('visibilitychange');
  assert.equal(env.runRaf(40), true, 'visible tab should queue and execute a frame');
  assert.equal(env.drawCalls, 1);
});
