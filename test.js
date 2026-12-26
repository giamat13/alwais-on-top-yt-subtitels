// node test.js
const assert = require('assert');
const el = () => ({ style: {}, children: [], append(c) { this.children.push(c); } });
const page = el(), pipBody = el();
let lines = [{ textContent: 'שלום' }, { textContent: 'world' }], notify, closed, off;
global.document = { body: page, createElement: el, querySelectorAll: () => lines };
global.documentPictureInPicture = {
  requestWindow: async () => ({
    document: { body: pipBody, createElement: el },
    addEventListener: (_, f) => { closed = f; },
  }),
};
global.MutationObserver = class {
  constructor(f) { notify = f; }
  observe() {}
  disconnect() { off = true; }
};

require('./content.js');
page.children[0].onclick().then(() => {
  const text = pipBody.children[0];
  assert.strictEqual(text.textContent, 'שלום\nworld');
  lines = [];
  notify();
  assert.strictEqual(text.textContent, '');
  closed();
  assert(off);
  console.log('ok');
});
