/* ============================================================
   BiteRoute - Online Food Ordering & Delivery System
   Plain JavaScript, no frameworks. Runs by opening index.html.

   Modules in this file:
     1. Storage (localStorage "database")
     2. Helpers (escape, money, toast, modal)
     3. Auth (register, login, logout, roles)
     4. Cart & coupons
     5. Orders (place, cancel, status flow, rider assignment)
     6. Views (pages) + hash router
     7. Event handling
   ============================================================ */
{
  'use strict';

  /* ---------- 1. Storage ---------- */
  const DB_KEY = 'biteroute_db_v1';
  const CUR = '₹';
  const TAX_RATE = 0.05;                       // 5% GST
  const STATUSES = ['Placed', 'Accepted', 'Preparing', 'Out for delivery', 'Delivered'];
  const COUPONS = {
    WELCOME50: { type: 'flat', value: 50, min: 199, text: '₹50 off on orders above ₹199' },
    FEAST20:   { type: 'pct',  value: 20, max: 100, min: 299, text: '20% off (up to ₹100) above ₹299' }
  };

  const clone = o => JSON.parse(JSON.stringify(o));
  function loadDB() {
    try { const s = localStorage.getItem(DB_KEY); if (s) return JSON.parse(s); } catch (e) { /* storage blocked */ }
    return clone(SEED);
  }
  let db = loadDB();
  function saveDB() { try { localStorage.setItem(DB_KEY, JSON.stringify(db)); } catch (e) { /* ignore */ } }

  // Session + cart are kept per browser tab (sessionStorage) so you can be
  // "admin" in one tab and "customer" in another at the same time.
  const ss = {
    get(k, d) { try { const v = sessionStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  };
  let session = ss.get('br_session', null);          // logged-in email
  let cart = ss.get('br_cart', { rId: null, items: {}, coupon: null });
  const saveCart = () => ss.set('br_cart', cart);

  /* ---------- 2. Helpers ---------- */
  const $ = s => document.querySelector(s);
  const app = $('#app');
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => CUR + Math.round(n).toLocaleString('en-IN');
  const when = t => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const statusClass = s => 's-' + s.replace(/ /g, '-');
  const pill = s => `<span class="status ${statusClass(s)}">${esc(s)}</span>`;
  const rest = id => db.restaurants.find(r => r.id === id);
  const item = id => db.menu.find(m => m.id === id);
  const me = () => (session ? db.users.find(u => u.email === session) : null);
  const vegMark = v => `<span class="vg ${v ? '' : 'nv'}" title="${v ? 'Veg' : 'Non-veg'}"></span>`;

  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  let modalYes = null;
  function openModal(html, onYes) {
    const m = $('#modal');
    m.innerHTML = `<div class="dialog" role="dialog" aria-modal="true">${html}</div>`;
    m.hidden = false; modalYes = onYes || null;
    const f = m.querySelector('input,select,textarea,button'); if (f) f.focus();
  }
  function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; modalYes = null; }
  function confirmBox(title, text, yesLabel, onYes) {
    openModal(`<h2>${esc(title)}</h2><p>${esc(text)}</p>
      <div class="acts"><button class="btn alt" data-act="closeModal">Cancel</button>
      <button class="btn" data-act="modalYes">${esc(yesLabel)}</button></div>`, onYes);
  }

  /* ---------- 3. Auth ---------- */
  function login(email, pass) {
    const u = db.users.find(x => x.email.toLowerCase() === email.trim().toLowerCase() && x.pass === pass);
    if (!u) return 'Wrong email or password.';
    session = u.email; ss.set('br_session', session); return null;
  }
  function register(name, email, phone, pass) {
    email = email.trim().toLowerCase();
    if (name.trim().length < 2) return 'Please enter your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Please enter a valid email.';
    if (!/^\d{10}$/.test(phone)) return 'Phone number must be 10 digits.';
    if (pass.length < 6) return 'Password must be at least 6 characters.';
    if (db.users.some(u => u.email === email)) return 'An account with this email already exists.';
    db.users.push({ name: name.trim(), email, phone, pass, role: 'customer' }); saveDB();
    session = email; ss.set('br_session', session); return null;
  }
  function logout() { session = null; ss.set('br_session', null); toast('Logged out'); location.hash = '#home'; render(); }
  function homeFor(u) { return !u ? '#home' : u.role === 'admin' ? '#admin' : u.role === 'rider' ? '#rider' : '#home'; }

  /* ---------- 4. Cart & coupons ---------- */
  const cartCount = () => Object.values(cart.items).reduce((a, b) => a + b, 0);
  function cartLines() {
    return Object.entries(cart.items).map(([id, qty]) => ({ ...item(id), qty })).filter(l => l.id);
  }
  function bill() {
    const lines = cartLines();
    const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
    const r = rest(cart.rId);
    const fee = lines.length && r ? (subtotal >= 499 ? 0 : r.fee) : 0;   // free delivery above ₹499
    let discount = 0, couponMsg = '';
    if (cart.coupon) {
      const c = COUPONS[cart.coupon];
      if (subtotal < c.min) couponMsg = `Add ${money(c.min - subtotal)} more to use ${cart.coupon}.`;
      else discount = c.type === 'flat' ? c.value : Math.min(c.max, subtotal * c.value / 100);
    }
    const tax = Math.round((subtotal - discount) * TAX_RATE);
    return { lines, subtotal, fee, discount, tax, total: Math.max(0, subtotal - discount + fee + tax), couponMsg };
  }
  function setQty(id, qty) {
    if (qty <= 0) delete cart.items[id]; else cart.items[id] = qty;
    if (!cartCount()) cart = { rId: null, items: {}, coupon: null };
    saveCart(); render(true);
  }
  function addToCart(id) {
    const m = item(id); if (!m) return;
    if (cart.rId && cart.rId !== m.rId && cartCount()) {
      confirmBox('Start a new cart?', `Your cart has items from ${rest(cart.rId).name}. Adding this will clear it.`, 'Clear & add', () => {
        cart = { rId: m.rId, items: { [id]: 1 }, coupon: null }; saveCart(); closeModal(); toast(`${m.name} added`); render(true);
      });
      return;
    }
    cart.rId = m.rId; cart.items[id] = (cart.items[id] || 0) + 1; saveCart();
    toast(`${m.name} added to cart`); render(true);
  }

  /* ---------- 5. Orders ---------- */
  function placeOrder(form) {
    const b = bill(); const u = me();
    const order = {
      id: 'BR' + db.nextOrder++, user: u.email, rId: cart.rId,
      items: b.lines.map(l => ({ id: l.id, name: l.name, price: l.price, qty: l.qty, veg: l.veg })),
      subtotal: b.subtotal, fee: b.fee, discount: b.discount, coupon: b.discount ? cart.coupon : null, tax: b.tax, total: b.total,
      name: form.name, phone: form.phone, address: form.address, note: form.note, payment: form.payment,
      paid: form.payment !== 'Cash on delivery',
      status: 'Placed', history: [{ s: 'Placed', t: Date.now() }], rider: null, placedAt: Date.now()
    };
    db.orders.push(order); saveDB();
    cart = { rId: null, items: {}, coupon: null }; saveCart();
    return order;
  }
  function setStatus(o, s) {
    if (o.status === s) return;
    o.status = s; o.history.push({ s, t: Date.now() });
    if (s === 'Delivered' && o.payment === 'Cash on delivery') o.paid = true;
    saveDB();
  }
  const riders = () => db.users.filter(u => u.role === 'rider');
  const userName = email => (db.users.find(u => u.email === email) || {}).name || email;

  /* ---------- 6. Views ---------- */
  let filters = { q: '', cuisine: 'All', veg: false };

  function renderNav() {
    const u = me(); const h = location.hash || '#home';
    const a = (href, label) => `<a href="${href}" class="${h.startsWith(href) ? 'on' : ''}">${label}</a>`;
    let html = '';
    if (!u || u.role === 'customer') {
      html += a('#home', 'Restaurants') + a('#cart', `Cart${cartCount() ? `<span class="badge">${cartCount()}</span>` : ''}`);
      if (u) html += a('#orders', 'My orders');
    }
    if (u && u.role === 'admin') html += a('#admin', 'Admin panel');
    if (u && u.role === 'rider') html += a('#rider', 'My deliveries');
    html += u ? `<span class="who">Hi, ${esc(u.name.split(' ')[0])}</span><button data-act="logout">Log out</button>` : a('#login', 'Log in');
    $('#nav').innerHTML = html;
  }

  /* Home: restaurant list with search & filters */
  function viewHome() {
    const cuisines = ['All', ...new Set(db.restaurants.map(r => r.cuisine))];
    return `
    <section class="band hero"><div class="wrap">
      <h1>Hot food from your favourite kitchens, delivered fast</h1>
      <p>Browse ${db.restaurants.length} local restaurants, build your order and track it live from kitchen to doorstep.</p>
      <div class="searchbar">
        <input type="text" id="q" placeholder="Search restaurants or dishes (e.g. dosa, pizza)" value="${esc(filters.q)}" aria-label="Search">
      </div>
      <div class="chips">
        ${cuisines.map(c => `<button class="chip ${filters.cuisine === c ? 'on' : ''}" data-act="cuisine" data-id="${esc(c)}">${esc(c)}</button>`).join('')}
        <label class="toggle chip" style="margin:0"><input type="checkbox" id="vegOnly" ${filters.veg ? 'checked' : ''}> Pure veg</label>
      </div>
    </div></section>
    <section class="band"><div class="wrap">
      <h2 id="rcount"></h2>
      <div class="grid" id="rgrid"></div>
    </div></section>`;
  }
  function drawGrid() {
    const q = filters.q.trim().toLowerCase();
    const list = db.restaurants.filter(r => {
      if (filters.cuisine !== 'All' && r.cuisine !== filters.cuisine) return false;
      const dishes = db.menu.filter(m => m.rId === r.id && m.available);
      if (filters.veg && !dishes.some(m => m.veg)) return false;
      if (!q) return true;
      return r.name.toLowerCase().includes(q) || r.cuisine.toLowerCase().includes(q) || dishes.some(m => m.name.toLowerCase().includes(q));
    });
    $('#rcount').textContent = list.length ? `${list.length} restaurant${list.length > 1 ? 's' : ''} near you` : 'No matches';
    $('#rgrid').innerHTML = list.length ? list.map(r => {
      const q2 = q && db.menu.find(m => m.rId === r.id && m.name.toLowerCase().includes(q));
      return `<a class="rcard ${r.open ? '' : 'closed'}" href="#restaurant-${esc(r.id)}">
        <div class="rimg" style="background:${esc(r.color)}22">${esc(r.emoji)}<span class="tag">${r.open ? `${r.time} min` : 'Closed now'}</span></div>
        <div class="rbody"><h3>${esc(r.name)}</h3>
          <div class="meta"><span class="rating">★ ${esc(r.rating)}</span><span>${esc(r.cuisine)}</span><span>${esc(r.area)}</span><span>Delivery ${money(r.fee)}</span></div>
          ${q2 ? `<p class="small muted" style="margin:8px 0 0">Has: ${esc(q2.name)}</p>` : ''}
        </div></a>`;
    }).join('') : `<div class="empty" style="grid-column:1/-1">No restaurants match your search. Try another dish or clear the filters.</div>`;
  }

  /* Restaurant menu */
  function cartSide() {
    const b = bill();
    if (!b.lines.length) return `<h3>Your cart</h3><p class="muted">Your cart is empty. Add a dish to get started.</p>`;
    return `<h3>Your cart</h3><p class="small muted">From ${esc(rest(cart.rId).name)}</p>
      ${b.lines.map(l => `<div class="cline"><span>${vegMark(l.veg)}${esc(l.name)}</span>${stepper(l.id, l.qty)}<span class="price">${money(l.price * l.qty)}</span></div>`).join('')}
      <div class="rows" style="margin-top:10px"><div><span>Subtotal</span><b>${money(b.subtotal)}</b></div></div>
      <a class="btn block" href="#cart" style="margin-top:10px">View cart & checkout</a>`;
  }
  const stepper = (id, qty) => `<span class="stepper"><button data-act="dec" data-id="${id}" aria-label="Remove one">−</button><span>${qty}</span><button data-act="inc" data-id="${id}" aria-label="Add one">+</button></span>`;

  function viewRestaurant(id) {
    const r = rest(id);
    if (!r) return `<section class="band"><div class="wrap empty">Restaurant not found. <a href="#home">Back to restaurants</a></div></section>`;
    const items = db.menu.filter(m => m.rId === id && (!filters.veg || m.veg));
    const cats = [...new Set(items.map(m => m.cat))];
    return `
    <section class="band" style="background:${esc(r.color)}"><div class="wrap rhead">
      <div class="big">${esc(r.emoji)}</div>
      <div><h1 style="margin:0">${esc(r.name)}</h1>
        <div class="meta"><span class="rating">★ ${esc(r.rating)}</span><span>${esc(r.cuisine)}</span><span>${esc(r.area)}</span><span>${r.time} min</span><span>Delivery ${money(r.fee)} (free above ₹499)</span></div>
        ${r.open ? '' : '<p style="margin:8px 0 0;font-weight:700">This restaurant is closed right now. You can browse the menu but not order.</p>'}
      </div></div></section>
    <section class="band"><div class="wrap split">
      <div>
        <label class="toggle"><input type="checkbox" id="vegOnly" ${filters.veg ? 'checked' : ''}> Show veg only</label>
        ${cats.length ? cats.map(c => `<h2 class="cat">${esc(c)}</h2>` + items.filter(m => m.cat === c).map(m => `
          <div class="item">
            <div class="pic">${esc(m.emoji)}</div>
            <div><h3>${vegMark(m.veg)}${esc(m.name)}</h3><p>${esc(m.desc)}</p><span class="price">${money(m.price)}</span></div>
            <div class="add">${!m.available ? '<span class="muted small">Sold out</span>' : !r.open ? '' :
              cart.items[m.id] ? stepper(m.id, cart.items[m.id]) : `<button class="btn alt sm" data-act="add" data-id="${m.id}">Add +</button>`}</div>
          </div>`).join('')).join('') : '<div class="empty">No dishes match this filter.</div>'}
      </div>
      <aside class="side menu-side" id="side">${cartSide()}</aside>
    </div></section>
    ${cartCount() ? `<a class="mobilecart" href="#cart"><span>${cartCount()} item(s) | ${money(bill().subtotal)}</span><span>View cart →</span></a>` : ''}`;
  }

  /* Cart */
  function billRows(b) {
    return `<div class="rows">
      <div><span>Item total</span><span>${money(b.subtotal)}</span></div>
      ${b.discount ? `<div><span>Coupon discount</span><span style="color:var(--green)">−${money(b.discount)}</span></div>` : ''}
      <div><span>Delivery fee</span><span>${b.fee ? money(b.fee) : 'FREE'}</span></div>
      <div><span>GST (5%)</span><span>${money(b.tax)}</span></div>
      <div class="total"><span>To pay</span><span>${money(b.total)}</span></div></div>`;
  }
  function viewCart() {
    const b = bill();
    if (!b.lines.length) return `<section class="band"><div class="wrap empty"><h2>Your cart is empty</h2><p>Looks like you haven't added anything yet.</p><a class="btn" href="#home">Browse restaurants</a></div></section>`;
    const r = rest(cart.rId);
    return `<section class="band"><div class="wrap split">
      <div class="box"><h2>Cart · ${esc(r.name)}</h2>
        ${b.lines.map(l => `<div class="cline"><span>${vegMark(l.veg)}${esc(l.name)}<br><span class="small muted">${money(l.price)} each</span></span>${stepper(l.id, l.qty)}<span class="price">${money(l.price * l.qty)}</span></div>`).join('')}
        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-top:12px">
          <a href="#restaurant-${esc(r.id)}" class="btn alt sm">+ Add more items</a>
          <button class="btn alt sm" data-act="clearCart">Clear cart</button></div>
      </div>
      <aside class="side">
        <h3>Apply coupon</h3>
        ${cart.coupon ? `<p><b>${esc(cart.coupon)}</b> applied. <button class="link" data-act="removeCoupon">Remove</button></p>${b.couponMsg ? `<p class="err">${esc(b.couponMsg)}</p>` : ''}` :
          `<div class="coupon"><input type="text" id="coupon" placeholder="Enter code" aria-label="Coupon code"><button class="btn dark" data-act="applyCoupon">Apply</button></div><p class="err" id="couponErr"></p>
           <p class="small muted">Try ${Object.entries(COUPONS).map(([k, c]) => `<b>${k}</b> (${esc(c.text)})`).join(' or ')}</p>`}
        <h3 style="margin-top:16px">Bill details</h3>${billRows(b)}
        <a class="btn block" href="#checkout" style="margin-top:14px">Proceed to checkout</a>
        ${me() ? '' : '<p class="small muted">You will be asked to log in first.</p>'}
      </aside></div></section>`;
  }

  /* Checkout */
  function viewCheckout() {
    const b = bill(); const u = me();
    if (!b.lines.length) return viewCart();
    return `<section class="band"><div class="wrap split">
      <form class="box" id="checkoutForm" novalidate>
        <h2>Delivery details</h2>
        <div class="two">
          <div><label for="cName">Full name</label><input type="text" id="cName" value="${esc(u.name)}"></div>
          <div><label for="cPhone">Phone (10 digits)</label><input type="tel" id="cPhone" value="${esc(u.phone || '')}" maxlength="10"></div>
        </div>
        <label for="cAddr">Delivery address</label><textarea id="cAddr" placeholder="House no., street, area, city, PIN"></textarea>
        <label for="cNote">Instructions for restaurant / rider (optional)</label><input type="text" id="cNote" placeholder="e.g. less spicy, ring the bell">
        <h3 style="margin-top:18px">Payment method</h3>
        <div class="pay">
          <label><input type="radio" name="pay" value="Cash on delivery" checked> Cash on delivery</label>
          <label><input type="radio" name="pay" value="UPI (simulated)"> UPI (simulated, no real payment)</label>
          <label><input type="radio" name="pay" value="Card (simulated)"> Debit / credit card (simulated, no real payment)</label>
        </div>
        <p class="err" id="coErr"></p>
        <button class="btn block" type="submit" style="margin-top:8px">Place order · ${money(b.total)}</button>
      </form>
      <aside class="side"><h3>Order summary</h3><p class="small muted">${esc(rest(cart.rId).name)}</p>
        ${b.lines.map(l => `<div class="rows"><div><span>${l.qty} × ${esc(l.name)}</span><span>${money(l.qty * l.price)}</span></div></div>`).join('')}
        <hr style="border:0;border-top:1px dashed var(--line)">${billRows(b)}</aside>
    </div></section>`;
  }

  /* Tracking */
  function viewTrack(id) {
    const o = db.orders.find(x => x.id === id); const u = me();
    if (!o || (u.role === 'customer' && o.user !== u.email)) return `<section class="band"><div class="wrap empty">Order not found. <a href="#orders">See your orders</a></div></section>`;
    const r = rest(o.rId); const cancelled = o.status === 'Cancelled';
    const idx = STATUSES.indexOf(o.status);
    const timeOf = s => { const h = o.history.find(x => x.s === s); return h ? when(h.t) : ''; };
    const label = { 'Placed': 'Order placed', 'Accepted': 'Restaurant accepted', 'Preparing': 'Food is being prepared', 'Out for delivery': 'Out for delivery', 'Delivered': 'Delivered. Enjoy your meal!' };
    const steps = cancelled
      ? `<li class="done"><span class="dot">✓</span><b>Order placed</b><span class="small muted">${timeOf('Placed')}</span></li><li class="x"><span class="dot">✕</span><b>Order cancelled</b><span class="small muted">${timeOf('Cancelled')}</span></li>`
      : STATUSES.map((s, i) => `<li class="${i < idx || o.status === 'Delivered' ? 'done' : i === idx ? 'now' : ''}"><span class="dot">${i < idx || o.status === 'Delivered' ? '✓' : ''}</span><b>${label[s]}</b><span class="small muted">${timeOf(s) || (i > idx ? 'Pending' : '')}</span></li>`).join('');
    const rider = o.rider ? db.users.find(x => x.email === o.rider) : null;
    return `<section class="band"><div class="wrap split">
      <div class="box">
        <p class="muted small" style="margin:0">Order ${esc(o.id)} · ${when(o.placedAt)}</p>
        <h2>${cancelled ? 'This order was cancelled' : o.status === 'Delivered' ? 'Your order was delivered' : `Arriving in about ${r.time} min`}</h2>
        ${pill(o.status)}
        <ol class="route">${steps}</ol>
        ${rider ? `<p><b>Delivery partner:</b> ${esc(rider.name)} · ${esc(rider.phone)}</p>` : !cancelled && o.status !== 'Delivered' ? '<p class="muted">A delivery partner will be assigned soon.</p>' : ''}
        ${o.status === 'Placed' && u.role === 'customer' ? `<button class="btn alt" data-act="cancelOrder" data-id="${esc(o.id)}">Cancel order</button>` : ''}
        <p class="small muted">This page updates automatically when the restaurant or rider changes the status (try the admin panel in another tab).</p>
      </div>
      <aside class="side"><h3>${esc(r.name)}</h3>
        ${o.items.map(l => `<div class="rows"><div><span>${vegMark(l.veg)}${l.qty} × ${esc(l.name)}</span><span>${money(l.qty * l.price)}</span></div></div>`).join('')}
        <hr style="border:0;border-top:1px dashed var(--line)">${billRows(o)}
        <p class="small"><b>Deliver to:</b> ${esc(o.name)}, ${esc(o.address)}<br><b>Phone:</b> ${esc(o.phone)}<br><b>Payment:</b> ${esc(o.payment)} (${o.paid ? 'paid' : 'pay on delivery'})${o.note ? `<br><b>Note:</b> ${esc(o.note)}` : ''}</p>
      </aside></div></section>`;
  }

  /* My orders */
  function viewOrders() {
    const list = db.orders.filter(o => o.user === session).sort((a, b) => b.placedAt - a.placedAt);
    return `<section class="band"><div class="wrap"><h1>My orders</h1>
      ${list.length ? `<div class="olist">${list.map(o => `
        <div class="ocard"><div><h3 style="margin:0">${esc(rest(o.rId).name)} ${pill(o.status)}</h3>
          <p class="small muted" style="margin:4px 0">${esc(o.id)} · ${when(o.placedAt)} · ${money(o.total)}</p>
          <p class="small" style="margin:0">${o.items.map(l => `${l.qty} × ${esc(l.name)}`).join(', ')}</p></div>
          <div class="acts"><a class="btn alt sm" href="#track-${esc(o.id)}">${['Delivered', 'Cancelled'].includes(o.status) ? 'Details' : 'Track'}</a>
          <button class="btn sm" data-act="reorder" data-id="${esc(o.id)}">Reorder</button></div></div>`).join('')}</div>`
        : `<div class="empty"><p>You haven't placed any orders yet.</p><a class="btn" href="#home">Order now</a></div>`}
    </div></section>`;
  }

  /* Login / Register */
  let authTab = 'login';
  function viewLogin() {
    return `<section class="band"><div class="wrap auth">
      <div class="tabs"><button class="${authTab === 'login' ? 'on' : ''}" data-act="authTab" data-id="login">Log in</button><button class="${authTab === 'register' ? 'on' : ''}" data-act="authTab" data-id="register">Create account</button></div>
      ${authTab === 'login' ? `
      <form id="loginForm" novalidate><h1>Welcome back</h1>
        <label for="lEmail">Email</label><input type="email" id="lEmail" autocomplete="username">
        <label for="lPass">Password</label><input type="password" id="lPass" autocomplete="current-password">
        <p class="err" id="authErr"></p><button class="btn block" type="submit">Log in</button></form>
      <div class="demo"><b>Demo accounts (click to fill)</b>
        <button class="btn alt sm" data-act="demo" data-id="customer@biteroute.test|user123">Customer: customer@biteroute.test / user123</button>
        <button class="btn alt sm" data-act="demo" data-id="admin@biteroute.test|admin123">Admin: admin@biteroute.test / admin123</button>
        <button class="btn alt sm" data-act="demo" data-id="rider@biteroute.test|rider123">Delivery rider: rider@biteroute.test / rider123</button></div>` : `
      <form id="regForm" novalidate><h1>Create your account</h1>
        <label for="rName">Full name</label><input type="text" id="rName">
        <label for="rEmail">Email</label><input type="email" id="rEmail">
        <label for="rPhone">Phone (10 digits)</label><input type="tel" id="rPhone" maxlength="10">
        <label for="rPass">Password (min 6 characters)</label><input type="password" id="rPass" autocomplete="new-password">
        <p class="err" id="authErr"></p><button class="btn block" type="submit">Create account</button></form>`}
    </div></section>`;
  }

  /* Admin panel */
  let adminTab = 'dashboard', adminFilter = 'Active', adminRest = 'r1';
  function viewAdmin() {
    const tabs = [['dashboard', 'Dashboard'], ['orders', 'Orders'], ['menu', 'Menu'], ['restaurants', 'Restaurants'], ['users', 'Users']];
    let body = '';
    if (adminTab === 'dashboard') {
      const delivered = db.orders.filter(o => o.status === 'Delivered');
      const active = db.orders.filter(o => !['Delivered', 'Cancelled'].includes(o.status));
      const counts = [...STATUSES, 'Cancelled'].map(s => [s, db.orders.filter(o => o.status === s).length]);
      const maxC = Math.max(1, ...counts.map(c => c[1]));
      const dish = {}; db.orders.filter(o => o.status !== 'Cancelled').forEach(o => o.items.forEach(l => { dish[l.name] = (dish[l.name] || 0) + l.qty; }));
      const top = Object.entries(dish).sort((a, b) => b[1] - a[1]).slice(0, 5);
      body = `<div class="stats">
        <div class="stat"><span class="muted small">Total orders</span><b>${db.orders.length}</b></div>
        <div class="stat"><span class="muted small">Active orders</span><b>${active.length}</b></div>
        <div class="stat"><span class="muted small">Revenue (delivered)</span><b>${money(delivered.reduce((s, o) => s + o.total, 0))}</b></div>
        <div class="stat"><span class="muted small">Customers</span><b>${db.users.filter(u => u.role === 'customer').length}</b></div></div>
      <div class="split" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))">
        <div class="box"><h3>Orders by status</h3><div class="bars">${counts.map(([s, n]) => `<div><span>${esc(s)}</span><span class="bar"><i style="width:${n / maxC * 100}%"></i></span><b class="num">${n}</b></div>`).join('')}</div></div>
        <div class="box"><h3>Top selling dishes</h3>${top.length ? `<div class="bars">${top.map(([n, q]) => `<div><span>${esc(n)}</span><span class="bar"><i style="width:${q / top[0][1] * 100}%;background:var(--saffron)"></i></span><b>${q}</b></div>`).join('')}</div>` : '<p class="muted">No orders yet. Place one as a customer to see data here.</p>'}</div>
      </div>`;
    }
    if (adminTab === 'orders') {
      const list = db.orders.filter(o => adminFilter === 'All' ? true : adminFilter === 'Active' ? !['Delivered', 'Cancelled'].includes(o.status) : o.status === adminFilter).sort((a, b) => b.placedAt - a.placedAt);
      body = `<div class="toolbar"><h2 style="margin:0">Manage orders</h2>
        <select id="adminFilter" aria-label="Filter orders">${['Active', 'All', ...STATUSES, 'Cancelled'].map(s => `<option ${s === adminFilter ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
        ${list.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Order</th><th>Customer</th><th>Restaurant</th><th>Items</th><th class="num">Total</th><th>Status</th><th>Rider</th></tr></thead><tbody>
        ${list.map(o => `<tr><td data-l="Order"><a href="#track-${esc(o.id)}">${esc(o.id)}</a><br><span class="small muted">${when(o.placedAt)}</span></td>
          <td data-l="Customer">${esc(o.name)}<br><span class="small muted">${esc(o.phone)}</span></td>
          <td data-l="Restaurant">${esc(rest(o.rId).name)}</td>
          <td data-l="Items" class="small">${o.items.map(l => `${l.qty}× ${esc(l.name)}`).join(', ')}</td>
          <td data-l="Total" class="num">${money(o.total)}<br><span class="small muted">${o.paid ? 'Paid' : 'COD'}</span></td>
          <td data-l="Status"><select data-change="status" data-id="${esc(o.id)}" aria-label="Status for ${esc(o.id)}">${[...STATUSES, 'Cancelled'].map(s => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
          <td data-l="Rider"><select data-change="rider" data-id="${esc(o.id)}" aria-label="Rider for ${esc(o.id)}"><option value="">Not assigned</option>${riders().map(r => `<option value="${esc(r.email)}" ${o.rider === r.email ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></td></tr>`).join('')}
        </tbody></table></div>` : '<div class="empty">No orders in this view.</div>'}`;
    }
    if (adminTab === 'menu') {
      const list = db.menu.filter(m => m.rId === adminRest);
      body = `<div class="toolbar"><h2 style="margin:0">Menu items</h2>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><select id="adminRest" aria-label="Restaurant">${db.restaurants.map(r => `<option value="${esc(r.id)}" ${r.id === adminRest ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select>
        <button class="btn" data-act="itemForm">+ Add item</button></div></div>
        <div class="scroll"><table class="stack"><thead><tr><th>Dish</th><th>Category</th><th class="num">Price</th><th>Available</th><th>Actions</th></tr></thead><tbody>
        ${list.map(m => `<tr><td data-l="Dish">${esc(m.emoji)} ${vegMark(m.veg)}${esc(m.name)}</td><td data-l="Category">${esc(m.cat)}</td><td data-l="Price" class="num">${money(m.price)}</td>
          <td data-l="Available"><label class="toggle"><input type="checkbox" data-change="avail" data-id="${m.id}" ${m.available ? 'checked' : ''}> ${m.available ? 'Yes' : 'Sold out'}</label></td>
          <td data-l="Actions"><button class="btn alt sm" data-act="itemForm" data-id="${m.id}">Edit</button> <button class="btn alt sm" data-act="delItem" data-id="${m.id}">Delete</button></td></tr>`).join('')}
        </tbody></table></div>`;
    }
    if (adminTab === 'restaurants') {
      body = `<div class="toolbar"><h2 style="margin:0">Restaurants</h2><button class="btn" data-act="restForm">+ Add restaurant</button></div>
        <div class="scroll"><table class="stack"><thead><tr><th>Name</th><th>Cuisine</th><th>Area</th><th class="num">Delivery fee</th><th class="num">Dishes</th><th>Open</th></tr></thead><tbody>
        ${db.restaurants.map(r => `<tr><td data-l="Name">${esc(r.emoji)} ${esc(r.name)}</td><td data-l="Cuisine">${esc(r.cuisine)}</td><td data-l="Area">${esc(r.area)}</td><td data-l="Delivery fee" class="num">${money(r.fee)}</td>
          <td data-l="Dishes" class="num">${db.menu.filter(m => m.rId === r.id).length}</td>
          <td data-l="Open"><label class="toggle"><input type="checkbox" data-change="open" data-id="${esc(r.id)}" ${r.open ? 'checked' : ''}> ${r.open ? 'Open' : 'Closed'}</label></td></tr>`).join('')}
        </tbody></table></div>`;
    }
    if (adminTab === 'users') {
      body = `<h2>Registered users</h2><div class="scroll"><table class="stack"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th class="num">Orders</th></tr></thead><tbody>
        ${db.users.map(u => `<tr><td data-l="Name">${esc(u.name)}</td><td data-l="Email">${esc(u.email)}</td><td data-l="Phone">${esc(u.phone || '')}</td><td data-l="Role">${esc(u.role)}</td>
          <td data-l="Orders" class="num">${u.role === 'rider' ? db.orders.filter(o => o.rider === u.email).length + ' deliveries' : db.orders.filter(o => o.user === u.email).length}</td></tr>`).join('')}
        </tbody></table></div>`;
    }
    return `<section class="band"><div class="wrap"><h1>Admin panel</h1>
      <div class="tabs">${tabs.map(([k, l]) => `<button class="${adminTab === k ? 'on' : ''}" data-act="adminTab" data-id="${k}">${l}</button>`).join('')}</div>${body}</div></section>`;
  }

  function itemFormHtml(m) {
    const cats = [...new Set(db.menu.filter(x => x.rId === adminRest).map(x => x.cat))];
    return `<h2>${m ? 'Edit dish' : 'Add dish'} · ${esc(rest(adminRest).name)}</h2>
      <form id="itemForm" data-id="${m ? m.id : ''}" novalidate>
        <label for="iName">Dish name</label><input type="text" id="iName" value="${esc(m?.name)}">
        <label for="iDesc">Description</label><input type="text" id="iDesc" value="${esc(m?.desc)}">
        <div class="two"><div><label for="iPrice">Price (₹)</label><input type="number" id="iPrice" min="1" value="${esc(m?.price)}"></div>
          <div><label for="iCat">Category</label><input type="text" id="iCat" list="catList" value="${esc(m?.cat)}"><datalist id="catList">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div></div>
        <div class="two"><div><label for="iEmoji">Picture (emoji)</label><input type="text" id="iEmoji" value="${esc(m?.emoji || '🍽️')}"></div>
          <div><label>Type</label><label class="toggle" style="margin-top:12px"><input type="checkbox" id="iVeg" ${!m || m.veg ? 'checked' : ''}> Vegetarian</label></div></div>
        <p class="err" id="iErr"></p>
        <div class="acts"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn" type="submit">Save</button></div></form>`;
  }
  function restFormHtml() {
    return `<h2>Add restaurant</h2><form id="restForm" novalidate>
      <label for="nName">Name</label><input type="text" id="nName">
      <div class="two"><div><label for="nCuisine">Cuisine</label><input type="text" id="nCuisine" placeholder="e.g. Bengali"></div>
        <div><label for="nArea">Area</label><input type="text" id="nArea"></div></div>
      <div class="two"><div><label for="nFee">Delivery fee (₹)</label><input type="number" id="nFee" value="30"></div>
        <div><label for="nTime">Delivery time (min)</label><input type="number" id="nTime" value="30"></div></div>
      <div class="two"><div><label for="nEmoji">Picture (emoji)</label><input type="text" id="nEmoji" value="🍽️"></div>
        <div><label for="nColor">Theme colour</label><input type="color" id="nColor" value="#1971c2" style="width:100%;height:46px"></div></div>
      <p class="err" id="nErr"></p>
      <div class="acts"><button type="button" class="btn alt" data-act="closeModal">Cancel</button><button class="btn" type="submit">Add</button></div></form>`;
  }

  /* Rider panel */
  function viewRider() {
    const u = me();
    const mine = db.orders.filter(o => o.rider === u.email && !['Delivered', 'Cancelled'].includes(o.status));
    const open = db.orders.filter(o => !o.rider && ['Accepted', 'Preparing'].includes(o.status));
    const done = db.orders.filter(o => o.rider === u.email && o.status === 'Delivered');
    const card = (o, acts) => `<div class="ocard"><div><h3 style="margin:0">${esc(o.id)} ${pill(o.status)}</h3>
      <p class="small" style="margin:6px 0 0"><b>Pick up:</b> ${esc(rest(o.rId).name)}, ${esc(rest(o.rId).area)}<br><b>Drop:</b> ${esc(o.name)}, ${esc(o.address)} · ${esc(o.phone)}<br>
      <b>Collect:</b> ${o.paid ? 'Nothing (prepaid)' : money(o.total) + ' cash'}${o.note ? `<br><b>Note:</b> ${esc(o.note)}` : ''}</p></div><div class="acts">${acts}</div></div>`;
    return `<section class="band"><div class="wrap"><h1>My deliveries</h1>
      <div class="stats"><div class="stat"><span class="muted small">Active</span><b>${mine.length}</b></div>
        <div class="stat"><span class="muted small">Completed</span><b>${done.length}</b></div>
        <div class="stat"><span class="muted small">Cash collected</span><b>${money(done.filter(o => o.payment === 'Cash on delivery').reduce((s, o) => s + o.total, 0))}</b></div></div>
      <h2>Assigned to me</h2>
      ${mine.length ? `<div class="olist">${mine.map(o => card(o, o.status === 'Out for delivery'
        ? `<button class="btn" data-act="riderDeliver" data-id="${esc(o.id)}">Mark delivered</button>`
        : `<button class="btn" data-act="riderPick" data-id="${esc(o.id)}" ${o.status === 'Placed' ? 'disabled title="Waiting for restaurant"' : ''}>Picked up</button>`)).join('')}</div>` : '<div class="empty">No active deliveries.</div>'}
      <h2 style="margin-top:28px">Available to accept</h2>
      ${open.length ? `<div class="olist">${open.map(o => card(o, `<button class="btn alt" data-act="riderAccept" data-id="${esc(o.id)}">Accept delivery</button>`)).join('')}</div>` : '<div class="empty">No orders waiting for a rider. Orders appear here once a restaurant accepts them.</div>'}
    </div></section>`;
  }

  /* ---------- Router ---------- */
  let returnTo = null;
  function render(keepScroll) {
    const y = window.scrollY;
    const hash = (location.hash || '#home').slice(1);
    const [page, ...rest_] = hash.split('-'); const arg = rest_.join('-');
    const u = me();
    const needLogin = ['checkout', 'orders', 'track', 'admin', 'rider'];
    if (needLogin.includes(page) && !u) { returnTo = '#' + hash; location.hash = '#login'; return; }
    if (page === 'admin' && u.role !== 'admin') { location.hash = homeFor(u); return; }
    if (page === 'rider' && u.role !== 'rider') { location.hash = homeFor(u); return; }
    if (page === 'login' && u) { location.hash = homeFor(u); return; }

    const views = { home: viewHome, restaurant: () => viewRestaurant(arg), cart: viewCart, checkout: viewCheckout, track: () => viewTrack(arg), orders: viewOrders, login: viewLogin, admin: viewAdmin, rider: viewRider };
    app.innerHTML = (views[page] || viewHome)();
    if (page === 'home' || !views[page]) drawGrid();
    renderNav();
    if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
  }

  /* ---------- 7. Events ---------- */
  const actions = {
    add: id => addToCart(id),
    inc: id => setQty(id, (cart.items[id] || 0) + 1),
    dec: id => setQty(id, (cart.items[id] || 0) - 1),
    clearCart: () => confirmBox('Clear cart?', 'All items will be removed.', 'Clear', () => { cart = { rId: null, items: {}, coupon: null }; saveCart(); closeModal(); render(); }),
    applyCoupon: () => {
      const code = $('#coupon').value.trim().toUpperCase();
      if (!COUPONS[code]) { $('#couponErr').textContent = 'Invalid coupon code.'; return; }
      cart.coupon = code; saveCart(); toast(`${code} applied`); render(true);
    },
    removeCoupon: () => { cart.coupon = null; saveCart(); render(true); },
    cuisine: id => { filters.cuisine = id; render(true); },
    logout,
    authTab: id => { authTab = id; render(true); },
    demo: id => { const [e, p] = id.split('|'); $('#lEmail').value = e; $('#lPass').value = p; },
    cancelOrder: id => confirmBox('Cancel this order?', 'You can only cancel before the restaurant accepts it.', 'Yes, cancel', () => {
      const o = db.orders.find(x => x.id === id); if (o && o.status === 'Placed') { setStatus(o, 'Cancelled'); toast('Order cancelled'); }
      closeModal(); render(true);
    }),
    reorder: id => {
      const o = db.orders.find(x => x.id === id);
      const go = () => {
        cart = { rId: o.rId, items: {}, coupon: null };
        o.items.forEach(l => { const m = item(l.id); if (m && m.available) cart.items[l.id] = l.qty; });
        if (!cartCount()) cart.rId = null;
        saveCart(); closeModal(); toast('Items added to cart'); location.hash = '#cart';
      };
      if (cartCount()) confirmBox('Replace cart?', 'Your current cart will be replaced with this order.', 'Replace', go); else go();
    },
    adminTab: id => { adminTab = id; render(); },
    itemForm: id => openModal(itemFormHtml(id ? item(id) : null)),
    delItem: id => confirmBox('Delete dish?', `"${item(id).name}" will be removed from the menu.`, 'Delete', () => {
      db.menu = db.menu.filter(m => m.id !== id); delete cart.items[id]; saveCart(); saveDB(); closeModal(); toast('Dish deleted'); render(true);
    }),
    restForm: () => openModal(restFormHtml()),
    riderAccept: id => { const o = db.orders.find(x => x.id === id); if (o && !o.rider) { o.rider = session; saveDB(); toast(`${id} accepted`); } render(true); },
    riderPick: id => { const o = db.orders.find(x => x.id === id); if (o) { setStatus(o, 'Out for delivery'); toast('Marked as picked up'); } render(true); },
    riderDeliver: id => { const o = db.orders.find(x => x.id === id); if (o) { setStatus(o, 'Delivered'); toast('Delivered. Great job!'); } render(true); },
    reset: () => confirmBox('Reset demo data?', 'All orders, new users and menu changes will be erased and the sample data restored.', 'Reset', () => {
      db = clone(SEED); saveDB(); cart = { rId: null, items: {}, coupon: null }; saveCart(); session = null; ss.set('br_session', null);
      closeModal(); toast('Demo data restored'); location.hash = '#home'; render();
    }),
    closeModal,
    modalYes: () => modalYes && modalYes()
  };

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const fn = actions[b.dataset.act]; if (fn) { e.preventDefault(); fn(b.dataset.id, b); }
  });
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#modal').hidden) closeModal();
    if (e.key === 'Enter' && e.target.id === 'coupon') actions.applyCoupon();
  });

  document.addEventListener('input', e => {
    if (e.target.id === 'q') { filters.q = e.target.value; drawGrid(); }
  });

  document.addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'vegOnly') { filters.veg = t.checked; render(true); return; }
    if (t.id === 'adminFilter') { adminFilter = t.value; render(true); return; }
    if (t.id === 'adminRest') { adminRest = t.value; render(true); return; }
    const kind = t.dataset.change; if (!kind) return;
    if (kind === 'status') { const o = db.orders.find(x => x.id === t.dataset.id); setStatus(o, t.value); toast(`${o.id} → ${t.value}`); }
    if (kind === 'rider') { const o = db.orders.find(x => x.id === t.dataset.id); o.rider = t.value || null; saveDB(); toast(t.value ? `Assigned to ${userName(t.value)}` : 'Rider removed'); }
    if (kind === 'avail') { const m = item(t.dataset.id); m.available = t.checked; saveDB(); }
    if (kind === 'open') { const r = rest(t.dataset.id); r.open = t.checked; saveDB(); }
    render(true);
  });

  document.addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target; const v = id => (f.querySelector('#' + id)?.value || '').trim();
    if (f.id === 'loginForm') {
      const err = login(v('lEmail'), f.querySelector('#lPass').value);
      if (err) { $('#authErr').textContent = err; return; }
      toast(`Welcome, ${me().name}`); location.hash = returnTo || homeFor(me()); returnTo = null; render();
    }
    if (f.id === 'regForm') {
      const err = register(v('rName'), v('rEmail'), v('rPhone'), f.querySelector('#rPass').value);
      if (err) { $('#authErr').textContent = err; return; }
      toast('Account created'); location.hash = returnTo || '#home'; returnTo = null; render();
    }
    if (f.id === 'checkoutForm') {
      const data = { name: v('cName'), phone: v('cPhone'), address: v('cAddr'), note: v('cNote'), payment: f.querySelector('input[name=pay]:checked').value };
      const err = data.name.length < 2 ? 'Please enter your name.' : !/^\d{10}$/.test(data.phone) ? 'Phone number must be 10 digits.' : data.address.length < 10 ? 'Please enter a complete delivery address.' : !rest(cart.rId).open ? 'Sorry, this restaurant just closed.' : '';
      if (err) { $('#coErr').textContent = err; return; }
      const o = placeOrder(data); toast(`Order ${o.id} placed!`); location.hash = '#track-' + o.id;
    }
    if (f.id === 'itemForm') {
      const name = v('iName'), price = Number(v('iPrice')), cat = v('iCat');
      if (!name || !cat || !(price > 0)) { $('#iErr').textContent = 'Name, category and a price above 0 are required.'; return; }
      const fields = { name, price, cat, desc: v('iDesc'), emoji: v('iEmoji') || '🍽️', veg: f.querySelector('#iVeg').checked };
      if (f.dataset.id) Object.assign(item(f.dataset.id), fields);
      else db.menu.push({ id: 'm' + Date.now(), rId: adminRest, available: true, ...fields });
      saveDB(); closeModal(); toast('Menu saved'); render(true);
    }
    if (f.id === 'restForm') {
      const name = v('nName'), cuisine = v('nCuisine');
      if (!name || !cuisine) { $('#nErr').textContent = 'Name and cuisine are required.'; return; }
      db.restaurants.push({ id: 'r' + Date.now(), name, cuisine, area: v('nArea') || 'City Centre', fee: Number(v('nFee')) || 0, time: Number(v('nTime')) || 30, emoji: v('nEmoji') || '🍽️', color: v('nColor'), rating: 4.0, open: true });
      saveDB(); closeModal(); toast('Restaurant added. Now add dishes in the Menu tab.'); render(true);
    }
  });

  // Keep pages in sync when another tab (e.g. admin) changes the data
  window.addEventListener('storage', e => {
    if (e.key !== DB_KEY) return;
    db = loadDB();
    const page = (location.hash || '#home').slice(1).split('-')[0];
    if (['track', 'orders', 'admin', 'rider'].includes(page) && $('#modal').hidden) render(true);
  });

  window.addEventListener('hashchange', () => { closeModal(); render(); });
  render();
}
