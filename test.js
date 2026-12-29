// node test.js
const assert = require('assert');
const el = () => ({ style: {}, children: [], append(c) { this.children.push(c); } });
const page = el(), pipBody = el();
let lines = [{ textContent: 'שלום' }, { textContent: 'world' }], notify, closed, off;
let click, badge, title;
let requests = 0;
let focuses = 0;
const tab = { id: 12, url: 'https://www.youtube.com/watch?v=test' };
global.location = new URL(tab.url);
global.chrome = {
  action: {
    onClicked: { addListener(handler) { click = handler; } },
    setBadgeText(options) { badge = options.text; },
    setTitle(options) { title = options.title; },
  },
  scripting: {
    async executeScript({ target, func }) {
      assert.strictEqual(target.tabId, tab.id);
      return [{ result: await func() }];
    },
  },
  runtime: { getManifest: () => require('./manifest.json') },
};
global.document = { body: page, createElement: el, querySelectorAll: () => lines };
global.documentPictureInPicture = {
  async requestWindow() {
    requests++;
    this.window = {
      document: { body: pipBody, createElement: el },
      focus() { focuses++; },
      addEventListener(name, handler) {
        assert.strictEqual(name, 'pagehide');
        closed = () => {
          this.closed = true;
          handler();
        };
      },
    };
    return this.window;
  },
};
global.MutationObserver = class {
  constructor(f) { notify = f; }
  observe() {}
  disconnect() { off = true; }
};

const manifest = chrome.runtime.getManifest();
assert(!manifest.content_scripts);
require('./' + manifest.background.service_worker);

async function test() {
  await click({ id: 9, url: 'https://example.org/' });
  assert.strictEqual(requests, 0);
  assert.strictEqual(badge, '!');
  await Promise.all([click(tab), click(tab)]);
  assert.strictEqual(page.children.length, 0);
  assert.strictEqual(requests, 1);
  assert.strictEqual(badge, '');
  assert.strictEqual(title, manifest.action.default_title);
  const text = pipBody.children[0];
  assert.strictEqual(text.dir, 'auto');
  assert.match(text.style.cssText, /scrollbar-width: none/);
  assert.strictEqual(text.textContent, 'שלום\nworld');
  await click(tab);
  assert.strictEqual(focuses, 1);
  assert.strictEqual(requests, 1);
  lines = [];
  notify();
  assert.strictEqual(text.textContent, '');
  closed();
  assert(off);
  await click(tab);
  assert.strictEqual(requests, 2);
  console.log('ok');
}

test();
