// node test.js
const assert = require('assert');
const el = () => ({
  style: {},
  children: [],
  attributes: {},
  writes: 0,
  append(c) { this.children.push(c); },
  setAttribute(name, value) { this.attributes[name] = value; },
  set textContent(value) { this.value = value; this.writes++; },
  get textContent() { return this.value; },
});
const page = el(), pipBody = el();
let lines = [{ textContent: 'שלום' }, { textContent: 'world' }], notify, closed, off;
let timer = null, timerId = 0, requests = 0;
global.document = { body: page, createElement: el, querySelectorAll: () => lines };
global.documentPictureInPicture = {
  requestWindow: async () => {
    requests++;
    return {
      document: { body: pipBody, createElement: el },
      addEventListener: (_, f) => { closed = f; },
      close() { closed(); },
      setTimeout(f) { timer = f; return ++timerId; },
      clearTimeout() { timer = null; },
    };
  },
};
global.MutationObserver = class {
  constructor(f) { notify = f; }
  observe() {}
  disconnect() { off = true; }
};

require('./content.js');
const button = page.children[0];
button.onclick().then(async () => {
  const text = pipBody.children[0];
  assert.strictEqual(button.attributes['aria-pressed'], 'true');
  assert.strictEqual(text.textContent, 'שלום\nworld');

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

  // The same fixed button closes the window and cleans up pending updates.
  lines = [{ textContent: 'caption' }];
  notify();
  lines = [];
  notify();
  assert(timer);
  await button.onclick();
  assert(off);
  assert.strictEqual(timer, null);
  assert.strictEqual(button.attributes['aria-pressed'], 'false');
  assert.strictEqual(requests, 1);

  await button.onclick();
  assert.strictEqual(requests, 2);
  console.log('ok');
});
