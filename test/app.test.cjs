const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { readFile } = require('node:fs/promises');
const { JSDOM } = require('jsdom');

let html, appSource, menu;
test.before(async () => {
  [html, appSource, menu] = await Promise.all([
    readFile(path.join(__dirname, '..', 'index.html'), 'utf8'),
    readFile(path.join(__dirname, '..', 'app.js'), 'utf8'),
    readFile(path.join(__dirname, '..', 'menu.json'), 'utf8').then(JSON.parse)
  ]);
});

async function mount(fetcher = async () => ({ ok: true, json: async () => menu })) {
  const dom = new JSDOM(html, { url: 'https://kedai.test/', runScripts: 'outside-only' });
  dom.window.fetch = fetcher;
  dom.window.HTMLElement.prototype.scrollIntoView = () => {};
  Object.defineProperty(dom.window.navigator, 'clipboard', { value: { writeText: async () => {} }, configurable: true });
  dom.window.eval(appSource);
  await new Promise(resolve => dom.window.setTimeout(resolve, 0));
  return dom;
}

test('menu mock dimuat dan filter kategori hanya menampilkan produk terkait', async () => {
  const dom = await mount();
  const { document, MouseEvent } = dom.window;
  assert.equal(document.querySelectorAll('.menu-card').length, 6);
  document.querySelector('[data-filter="Kopi"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
  assert.equal(document.querySelectorAll('.menu-card').length, 3);
  assert.ok([...document.querySelectorAll('.menu-cat')].every(el => el.textContent === 'Kopi'));
  dom.window.close();
});

test('keranjang menghitung kuantitas dan total, dan Escape menutup panel', async () => {
  const dom = await mount();
  const { document, MouseEvent, KeyboardEvent } = dom.window;
  document.querySelector('[data-add="kopi-sereh"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
  document.querySelector('#cart-open').click();
  document.querySelector('[data-step="1"]').click();
  assert.equal(document.querySelector('#cart-count').textContent, '2');
  assert.equal(document.querySelector('#cart-total').textContent, 'Rp 44.000');
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.equal(document.querySelector('#cart-panel').getAttribute('aria-hidden'), 'true');
  dom.window.close();
});

test('pesan antar meminta area dan memasukkannya satu kali ke ringkasan WhatsApp', async () => {
  const dom = await mount();
  const { document, Event, MouseEvent } = dom.window;
  document.querySelector('[data-add="kopi-sereh"]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
  document.querySelector('#cart-open').click();
  const delivery = document.querySelector('[value="Pesan antar"]');
  delivery.checked = true;
  delivery.dispatchEvent(new Event('change', { bubbles: true }));
  assert.equal(document.querySelector('[name="area"]').required, true);
  document.querySelector('[name="area"]').value = 'Cempaka';
  document.querySelector('[name="customer"]').value = 'Ratna';
  document.querySelector('[name="phone"]').value = '081234567890';
  document.querySelector('[name="note"]').value = 'Kurang gula';
  document.querySelector('#order-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  const summary = document.querySelector('#order-summary').value;
  assert.match(summary, /Pesan antar — Area: Cempaka/);
  assert.match(summary, /Catatan: Kurang gula/);
  assert.equal((summary.match(/Cempaka/g) || []).length, 1);
  assert.match(decodeURIComponent(document.querySelector('#whatsapp-link').href), /081234567890/);
  dom.window.close();
});

test('kegagalan memuat menu memberi pesan dan menonaktifkan promo', async () => {
  const dom = await mount(async () => { throw new Error('offline'); });
  const { document } = dom.window;
  assert.match(document.querySelector('#menu-grid').textContent, /Menu belum bisa dimuat/);
  assert.equal(document.querySelector('#breakfast-add').disabled, true);
  dom.window.close();
});
