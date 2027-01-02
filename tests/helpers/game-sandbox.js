const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createStrictMockCtx() {
  let opCount = 0;
  const gradientMock = {
    addColorStop(offset, color) {
      if (!Number.isFinite(offset) || offset < 0 || offset > 1) {
        throw new Error(`Invalid gradient offset: ${offset}`);
      }
      if (typeof color !== 'string' || !color) {
        throw new Error(`Invalid gradient color: ${color}`);
      }
    }
  };
  const checkNums = (fnName, args) => {
    for (const a of args) {
      if (typeof a === 'number' && !Number.isFinite(a)) {
        throw new Error(`Non-finite numeric arg in ctx.${fnName}: ${a}`);
      }
    }
  };
  const state = {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    font: '12px sans-serif',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    shadowColor: 'transparent',
    shadowBlur: 0,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    getOpCount: () => opCount,
    resetOpCount: () => {
      opCount = 0;
    },
    createLinearGradient(...args) {
      checkNums('createLinearGradient', args);
      return gradientMock;
    },
    createRadialGradient(...args) {
      checkNums('createRadialGradient', args);
      return gradientMock;
    },
    measureText(str) {
      return { width: String(str || '').length * 8 };
    }
  };

  return new Proxy(state, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return (...args) => {
        checkNums(String(prop), args);
        opCount += 1;
      };
    },
    set(target, prop, value) {
      if (typeof value === 'number' && !Number.isFinite(value)) {
        throw new Error(`Non-finite property assignment ctx.${String(prop)} = ${value}`);
      }
      target[prop] = value;
      return true;
    }
  });
}

function createMockElement(tag = 'div', id = '') {
  const classes = new Set();
  const attrs = new Map();
  const listeners = new Map();
  const children = [];
  const ctx = createStrictMockCtx();
  const el = {
    tagName: tag.toUpperCase(),
    id,
    hidden: false,
    disabled: false,
    textContent: '',
    innerHTML: '',
    title: '',
    type: '',
    width: 393,
    height: 780,
    dataset: {},
    style: {},
    children,
    classList: {
      add: (...cs) => cs.forEach((c) => classes.add(c)),
      remove: (...cs) => cs.forEach((c) => classes.delete(c)),
      toggle: (c, force) => {
        if (force === undefined) {
          if (classes.has(c)) classes.delete(c);
          else classes.add(c);
        } else if (force) {
          classes.add(c);
        } else {
          classes.delete(c);
        }
      },
      contains: (c) => classes.has(c)
    },
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: (k) => attrs.get(k) ?? null,
    addEventListener: (ev, fn) => {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    dispatchEvent: (ev) => {
      const fns = listeners.get(ev.type || ev) || [];
      fns.forEach((fn) => fn(ev));
    },
    click: () => {
      const fns = listeners.get('click') || [];
      fns.forEach((fn) => fn({ preventDefault() {}, stopPropagation() {} }));
    },
    appendChild: (child) => {
      children.push(child);
      return child;
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    scrollIntoView: () => {},
    focus: () => {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 393, height: 780 }),
    getContext: () => ctx,
    _ctx: ctx
  };
  let _innerHTML = '';
  Object.defineProperty(el, 'innerHTML', {
    get: () => _innerHTML,
    set: (v) => {
      _innerHTML = String(v || '');
      if (_innerHTML === '') children.length = 0;
    }
  });
  Object.defineProperty(el, 'className', {
    get: () => Array.from(classes).join(' '),
    set: (v) => {
      classes.clear();
      String(v || '')
        .split(/\s+/)
        .filter(Boolean)
        .forEach((c) => classes.add(c));
    }
  });
  return el;
}

function bootGameSandbox(initialStorage = {}) {
  const root = path.join(__dirname, '..', '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const catalogSrc = fs.readFileSync(path.join(root, 'catalog.js'), 'utf8');
  const gameSrc = fs.readFileSync(path.join(root, 'game.js'), 'utf8');

  const store = new Map(Object.entries(initialStorage).map(([k, v]) => [k, String(v)]));
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
    _dump: () => Object.fromEntries(store.entries())
  };

  const elementsById = new Map();
  const idMatches = html.matchAll(/\bid="([^"]+)"/g);
  for (const m of idMatches) {
    const id = m[1];
    elementsById.set(id, createMockElement(id === 'game-canvas' ? 'canvas' : 'div', id));
  }

  const documentListeners = new Map();
  const document = {
    hidden: false,
    getElementById: (id) => elementsById.get(id) || null,
    createElement: (tag) => createMockElement(tag),
    addEventListener: (ev, fn) => {
      if (!documentListeners.has(ev)) documentListeners.set(ev, []);
      documentListeners.get(ev).push(fn);
    },
    querySelector: () => null,
    querySelectorAll: () => []
  };

  const windowListeners = new Map();
  const windowObj = {
    __FLAPPY_ENABLE_TEST_HOOK__: true,
    devicePixelRatio: 2,
    innerWidth: 393,
    innerHeight: 852,
    location: { protocol: 'file:', reload: () => {} },
    localStorage,
    document,
    performance: { now: () => 1000 },
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    addEventListener: (ev, fn) => {
      if (!windowListeners.has(ev)) windowListeners.set(ev, []);
      windowListeners.get(ev).push(fn);
    }
  };
  const sandbox = {
    ...windowObj,
    console,
    Math,
    Date,
    JSON,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Set,
    Map,
    Promise,
    Error
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;

  const ctx = vm.createContext(sandbox);
  vm.runInContext(catalogSrc, ctx, { filename: 'catalog.js' });
  vm.runInContext(gameSrc, ctx, { filename: 'game.js' });

  return {
    window: sandbox,
    document,
    localStorage,
    elementsById,
    hook: sandbox.__FLAPPY_TEST__,
    createStrictMockCtx
  };
}

module.exports = { bootGameSandbox, createStrictMockCtx };
