// node test.js
const assert = require('assert');
const el = () => ({
  style: {},
  children: [],
  offsetWidth: 144,
  offsetHeight: 44,
  writes: 0,
  append(c) { this.children.push(c); },
  getBoundingClientRect() {
    return {
      left: parseFloat(this.style.left ?? '640'),
      top: parseFloat(this.style.top ?? '540'),
    };
  },
  contains(target) { return target === this; },
  setPointerCapture() {},
  set textContent(value) { this.value = value; this.writes++; },
  get textContent() { return this.value; },
});
const page = el(), pipBody = el();
let lines = [{ textContent: 'שלום' }, { textContent: 'world' }], notify, onClose, off;
let timer = null, timerId = 0, requests = 0, focuses = 0, activeWindow;
let failNext = false;
const storage = new Map();
const windowEvents = {};
global.window = {
  innerWidth: 800,
  innerHeight: 600,
  localStorage: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  },
  addEventListener: (name, handler) => { windowEvents[name] = handler; },
};
global.document = { body: page, createElement: el, querySelectorAll: () => lines };
global.documentPictureInPicture = {
  requestWindow: async () => {
    requests++;
    if (failNext) {
      failNext = false;
      throw new DOMException('Document PiP requires user activation', 'NotAllowedError');
    }
    activeWindow = {
      closed: false,
      document: { body: pipBody, createElement: el },
      addEventListener: (_, f) => { onClose = f; },
      focus() { focuses++; },
      close() { this.closed = true; onClose(); },
      setTimeout(f) { timer = f; return ++timerId; },
      clearTimeout() { timer = null; },
    };
    return activeWindow;
  },
};
global.MutationObserver = class {
  constructor(f) { notify = f; }
  observe() {}
  disconnect() { off = true; }
};

require('./content.js');
const button = page.children[0];
const click = () => button.onclick({ detail: 1, stopPropagation() {} });
const pointer = (clientX, clientY, type = 'pointermove') => ({
  pointerId: 1,
  isPrimary: true,
  button: 0,
  type,
  target: button,
  clientX,
  clientY,
  stopPropagation() {},
});

async function test() {
  // Dragging moves the button, saves its location, and never opens PiP.
  button.onpointerdown(pointer(650, 550));
  windowEvents.pointermove(pointer(210, 160));
  windowEvents.pointerup(pointer(210, 160));
  assert.strictEqual(button.style.left, '200px');
  assert.strictEqual(button.style.top, '150px');
  assert.deepStrictEqual(JSON.parse([...storage.values()][0]), { left: 200, top: 150 });
  await click();
  assert.strictEqual(requests, 0);

  // Dragging outside the viewport and resizing must keep the button accessible.
  button.onpointerdown(pointer(220, 170));
  windowEvents.pointermove(pointer(1000, 1000));
  windowEvents.pointerup(pointer(1000, 1000));
  assert.strictEqual(button.style.left, '656px');
  assert.strictEqual(button.style.top, '556px');
  window.innerWidth = 600;
  window.innerHeight = 400;
  windowEvents.resize();
  assert.strictEqual(button.style.left, '456px');
  assert.strictEqual(button.style.top, '356px');
  button.onpointerdown(pointer(470, 365));
  const opening = windowEvents.pointerup(pointer(470, 365, 'pointerup'));

  // The trusted pointer release opens PiP before click. Repeated clicks during
  // opening should still create just one window.
  await Promise.all([opening, click(), click()]);
  const text = pipBody.children[0];
  assert.strictEqual(requests, 1);
  assert.strictEqual(button.title, 'מעבר לחלון הכתוביות');
  assert.strictEqual(text.textContent, 'שלום\nworld');

  // A second click after opening should focus the window and keep it open.
  await click();
  assert.strictEqual(focuses, 1);
  assert.strictEqual(activeWindow.closed, false);
  assert.strictEqual(requests, 1);

  const writes = text.writes;
  notify();
  assert.strictEqual(text.writes, writes);

  // A short gap between captions should not flash an empty window.
  lines = [];
  notify();
  assert.strictEqual(text.textContent, 'שלום\nworld');
  assert(timer);
  lines = [{ textContent: 'next caption' }];
  notify();
  assert.strictEqual(text.textContent, 'next caption');
  assert.strictEqual(timer, null);

  // A sustained gap should clear the caption.
  lines = [];
  notify();
  const expire = timer;
  timer = null;
  expire();
  assert.strictEqual(text.textContent, '');

  // Closing the window itself cleans up pending updates.
  lines = [{ textContent: 'caption' }];
  notify();
  lines = [];
  notify();
  assert(timer);
  activeWindow.close();
  assert(off);
  assert.strictEqual(timer, null);
  assert.strictEqual(button.title, 'פתיחת חלון כתוביות צף');
  assert.strictEqual(requests, 1);

  await click();
  assert.strictEqual(requests, 2);

  // A rejected browser request should show the real error and allow another try.
  activeWindow.close();
  failNext = true;
  const warn = console.warn;
  let warning;
  console.warn = (message) => { warning = message; };
  try {
    await click();
  } finally {
    console.warn = warn;
  }
  assert.match(warning, /NotAllowedError: Document PiP requires user activation/);
  assert.match(button.title, /NotAllowedError/);
  await click();
  assert.strictEqual(button.textContent, 'כתוביות צפות');
  assert.strictEqual(activeWindow.closed, false);
  console.log('ok');
}

test();
