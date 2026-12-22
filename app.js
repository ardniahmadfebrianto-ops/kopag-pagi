const rupiah = value => `Rp ${new Intl.NumberFormat('id-ID').format(value)}`;
const grid = document.querySelector('#menu-grid');
const cart = new Map();
let menu = [];
let currentFilter = 'Semua';
let toastTimer;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}

function renderMenu() {
  const visible = menu.filter(item => currentFilter === 'Semua' || item.category === currentFilter);
  if (!visible.length) {
    grid.innerHTML = '<p class="empty-cart">Menu untuk kategori ini belum tersedia.</p>';
    return;
  }
  grid.innerHTML = visible.map(item => `
    <article class="menu-card">
      <div class="menu-photo">
        <img src="${escapeHtml(item.image)}" alt="Contoh foto ${escapeHtml(item.name)}" loading="lazy">
        <span class="menu-tag">${escapeHtml(item.tag)}</span>
      </div>
      <div class="menu-card-body">
        <span class="menu-cat">${escapeHtml(item.category)}</span>
        <div class="menu-title-row"><h3>${escapeHtml(item.name)}</h3><span class="menu-price">${rupiah(item.price)}</span></div>
        <p class="menu-description">${escapeHtml(item.description)}</p>
        <button class="add-button" data-add="${escapeHtml(item.id)}" aria-label="Tambah ${escapeHtml(item.name)} ke keranjang"><b>+</b> Tambah ke keranjang</button>
      </div>
    </article>`).join('');
}

function announce(message) {
  const toast = document.querySelector('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2300);
}

function total() {
  return [...cart].reduce((sum, [id, quantity]) => {
    const item = menu.find(product => product.id === id);
    return sum + (item ? item.price * quantity : 0);
  }, 0);
}

function renderCart() {
  const entries = [...cart].filter(([id]) => menu.some(item => item.id === id));
  document.querySelector('#cart-count').textContent = entries.reduce((sum, [, quantity]) => sum + quantity, 0);
  document.querySelector('#cart-total').textContent = rupiah(total());
  document.querySelector('#cart-items').innerHTML = entries.length ? entries.map(([id, quantity]) => {
    const item = menu.find(product => product.id === id);
    return `<div class="cart-row"><div><strong>${escapeHtml(item.name)}</strong><small>${rupiah(item.price)} · ${rupiah(item.price * quantity)}</small></div><div class="qty"><button type="button" data-qty="${escapeHtml(id)}" data-step="-1" aria-label="Kurangi ${escapeHtml(item.name)}">−</button><span>${quantity}</span><button type="button" data-qty="${escapeHtml(id)}" data-step="1" aria-label="Tambah ${escapeHtml(item.name)}">+</button></div></div>`;
  }).join('') : '<p class="empty-cart">Keranjangmu masih kosong. Pilih yang hangat-hangat dulu.</p>';
  document.querySelector('#order-result').hidden = true;
}

function add(id, amount = 1) {
  const item = menu.find(product => product.id === id);
  if (!item) return;
  const next = (cart.get(id) || 0) + amount;
  if (next <= 0) cart.delete(id); else cart.set(id, next);
  renderCart();
  if (amount > 0) announce(`${item.name} ditambahkan ke keranjang.`);
}

function openCart() {
  document.querySelector('#overlay').hidden = false;
  document.querySelector('#cart-panel').classList.add('open');
  document.querySelector('#cart-panel').setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  document.querySelector('#cart-close').focus();
}

function closeCart() {
  document.querySelector('#overlay').hidden = true;
  document.querySelector('#cart-panel').classList.remove('open');
  document.querySelector('#cart-panel').setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  document.querySelector('#cart-open').focus();
}

function updateFulfillment() {
  const isDelivery = document.querySelector('[name="fulfillment"]:checked').value === 'Pesan antar';
  const areaWrap = document.querySelector('#delivery-area-wrap');
  const areaInput = document.querySelector('[name="area"]');
  areaWrap.hidden = !isDelivery;
  areaInput.required = isDelivery;
  document.querySelector('#delivery-note').textContent = isDelivery
    ? 'Area dan ongkir belum dikonfirmasi. Ini hanya simulasi pesan antar.'
    : 'Ambil pesanan di kedai. Jam buka 07.00–20.00.';
}

async function loadMenu() {
  try {
    const response = await fetch('./menu.json');
    if (!response.ok) throw new Error('menu request failed');
    const data = await response.json();
    const valid = Array.isArray(data) && data.length > 0 && data.every(item =>
      typeof item.id === 'string' && typeof item.name === 'string' &&
      typeof item.category === 'string' && Number.isFinite(item.price) && item.price >= 0 &&
      typeof item.description === 'string' && typeof item.tag === 'string' &&
      typeof item.image === 'string' && /^https:\/\//.test(item.image));
    if (!valid) throw new Error('menu data invalid');
    menu = data;
    renderMenu();
    renderCart();
  } catch {
    grid.innerHTML = '<p class="empty-cart">Menu belum bisa dimuat. Coba muat ulang halaman atau hubungi kedai.</p>';
    document.querySelector('#breakfast-add').disabled = true;
  }
}

document.querySelector('.filters').addEventListener('click', event => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  currentFilter = button.dataset.filter;
  document.querySelectorAll('.filter').forEach(filter => filter.classList.toggle('active', filter === button));
  renderMenu();
});
grid.addEventListener('click', event => { const button = event.target.closest('[data-add]'); if (button) add(button.dataset.add); });
document.querySelector('#cart-items').addEventListener('click', event => { const button = event.target.closest('[data-qty]'); if (button) add(button.dataset.qty, Number(button.dataset.step)); });
document.querySelector('#cart-open').addEventListener('click', openCart);
document.querySelector('#cart-close').addEventListener('click', closeCart);
document.querySelector('#overlay').addEventListener('click', closeCart);
document.addEventListener('keydown', event => {
  const panel = document.querySelector('#cart-panel');
  if (event.key === 'Escape' && !document.querySelector('#overlay').hidden) closeCart();
  if (event.key === 'Tab' && !document.querySelector('#overlay').hidden) {
    const focusable = [...panel.querySelectorAll('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),a[href]')].filter(el => !el.closest('[hidden]'));
    const first = focusable[0], last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
});
document.querySelector('#breakfast-add').addEventListener('click', () => {
  add('aren-latte'); add('roti-srikaya'); openCart();
  announce('Paket pagi simulasi ditambahkan: Kopi Aren + Roti Srikaya.');
});
document.querySelectorAll('[name="fulfillment"]').forEach(input => input.addEventListener('change', updateFulfillment));
document.querySelector('#order-form').addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!cart.size) { announce('Tambahkan menu ke keranjang dulu, ya.'); return; }
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  const name = String(data.get('customer')).trim();
  const rawPhone = String(data.get('phone')).trim();
  const phoneInput = form.elements.phone;
  phoneInput.setCustomValidity('');
  if (!/^[0-9]{9,15}$/.test(rawPhone.replace(/[\s()+.-]/g, ''))) {
    phoneInput.setCustomValidity('Masukkan nomor WhatsApp berupa 9–15 angka.');
    phoneInput.reportValidity();
    return;
  }
  const fulfillment = String(data.get('fulfillment'));
  const area = fulfillment === 'Pesan antar' ? String(data.get('area') || '').trim() : '';
  const note = String(data.get('note')).trim();
  const lines = [...cart].map(([id, quantity]) => {
    const item = menu.find(product => product.id === id);
    return `• ${item.name} x${quantity} — ${rupiah(item.price * quantity)}`;
  });
  const summary = `PESANAN SIMULASI — Kedai Sereh\nNama: ${name}\nWhatsApp: ${rawPhone}\n${fulfillment}${area ? ` — Area: ${area}` : ''}\n\n${lines.join('\n')}\n\nTotal sementara: ${rupiah(total())}${note ? `\nCatatan: ${note}` : ''}\n\nCatatan: ini masih simulasi, mohon konfirmasi ketersediaan dan ongkir langsung ke kedai.`;
  document.querySelector('#order-summary').value = summary;
  document.querySelector('#whatsapp-link').href = `https://wa.me/?text=${encodeURIComponent(summary)}`;
  document.querySelector('#order-result').hidden = false;
  document.querySelector('#order-result').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});
document.querySelector('#order-form').addEventListener('input', event => {
  if (event.target === document.querySelector('[name="phone"]')) event.target.setCustomValidity('');
});
document.querySelector('#copy-order').addEventListener('click', async () => {
  const summary = document.querySelector('#order-summary');
  try { await navigator.clipboard.writeText(summary.value); announce('Ringkasan berhasil disalin.'); }
  catch { summary.select(); announce('Pilih lalu salin ringkasan pesanan.'); }
});

renderCart();
loadMenu();
