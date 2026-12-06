/* Laurel Fork Septic: owner dashboard prototype.
   Hash router + one render function per screen + fake actions. No backend: every action changes
   state in localStorage["lf_dash_v1"] and re-renders. Website leads are read (never written) from
   localStorage["lf_inbox"], which the public site's assets/js/leads.js fills. */
(function () {
  'use strict';

  var D = window.DEMO, KEY = 'lf_dash_v1', INBOX = 'lf_inbox';
  var S;                                   // persisted state
  var UI = { tier: 'all', channel: 'all', showHandled: false, inq: null, inqPicked: false, quote: null, picker: null, pick: {},
    compFilter: 'all', maintFilter: 'all', maintSel: {}, week: 0, noteOpen: null, lateOpen: null, chartTable: false };
  var view = document.getElementById('view');

  /* ---------------- helpers ---------------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function icon(n, cls) { return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function num(n) { return Math.round(n).toLocaleString('en-US'); }
  function plural(n, a, b) { return n + ' ' + (n === 1 ? a : (b || a + 's')); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dk(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function pk(k) { var p = String(k).split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }
  function today() { return dk(new Date()); }
  function addDays(k, n) { var d = pk(k); d.setDate(d.getDate() + n); return dk(d); }
  function diff(a, b) { return Math.round((pk(b) - pk(a)) / 864e5); }          // b − a in days
  function keyOf(iso) { return dk(new Date(iso)); }
  function nowISO() { return new Date().toISOString(); }
  function fmtDay(k) { return pk(k).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); }
  function fmtShort(k) { return pk(k).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  function fmtTime(iso) { return new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).toLowerCase().replace(/\s/g, ''); }
  function mmyyyy(k) { var d = pk(k); return pad(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function ago(iso) {
    var m = Math.round((Date.now() - Date.parse(iso)) / 60000), k = keyOf(iso), t = today();
    if (m < 1) return 'just now';
    if (m < 60) return m + ' min ago';
    if (k === t) return 'today ' + fmtTime(iso);
    if (k === addDays(t, -1)) return 'yesterday ' + fmtTime(iso);
    return fmtDay(k);
  }
  function hashStr(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function initials(name) { var w = String(name || '?').replace(/[^A-Za-z\s]/g, '').trim().split(/\s+/); return ((w[0] || '?')[0] + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase(); }
  var TINTS = ['sage', 'clay', 'mustard', 'cream', 'pine'];
  function ava(name, cls) { return '<span class="ava ava--' + TINTS[hashStr(name || '') % TINTS.length] + (cls ? ' ' + cls : '') + '" aria-hidden="true">' + esc(initials(name)) + '</span>'; }
  function digits(p) { return String(p || '').replace(/\D/g, '').slice(-10); }
  function first(name) { return String(name || '').split(/\s+/)[0]; }
  function nextId(prefix, list, start) { var m = start; list.forEach(function (x) { var n = parseInt(String(x.id).replace(/\D/g, ''), 10); if (n > m) m = n; }); return prefix + (m + 1); }
  function winOrder(w) { var n = parseInt(w, 10) || 0; return /am/.test(w) ? n : n < 12 ? n + 12 : n; }
  function byWin(a, b) { return winOrder(a.window) - winOrder(b.window); }
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  /* ---------------- state ---------------- */
  function fresh() { return JSON.parse(JSON.stringify(D.data)); }
  function shiftDates(o, n) {                     // keep relative dates relative when the demo is reopened on a later day
    if (Array.isArray(o)) { o.forEach(function (v, i) { o[i] = shiftVal(v, n); }); return o; }
    if (o && typeof o === 'object') Object.keys(o).forEach(function (k) { o[k] = shiftVal(o[k], n); });
    return o;
  }
  function shiftVal(v, n) {
    if (typeof v === 'string') {
      if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return addDays(v, n);
      if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v)) { var d = new Date(v); d.setDate(d.getDate() + n); return d.toISOString(); }
      return v;
    }
    return v && typeof v === 'object' ? shiftDates(v, n) : v;
  }
  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; }
    if (!s || s.v !== D.data.v || !s.seedDay) s = fresh();
    var n = diff(s.seedDay, today());
    if (n > 0) { var keepWeb = s.inquiries.filter(function (i) { return i.web; }); shiftDates(s, n); s.seedDay = today();
      // website leads carry real timestamps: don't move them
      keepWeb.forEach(function (w) { var orig = JSON.parse(localStorage.getItem(INBOX) || '[]').filter(function (l) { return l.id === w.id; })[0]; if (orig) w.at = orig.at; }); }
    S = s;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode: demo still works for this visit */ } }

  function cust(id) { for (var i = 0; i < S.customers.length; i++) if (S.customers[i].id === id) return S.customers[i]; return { id: id, name: 'Unknown', street: '', town: '', county: '', phone: '', email: '' }; }
  function addrOf(c) { return c.street ? c.street + (c.town && c.town !== c.street ? ', ' + c.town : '') : c.town || 'No address yet'; }
  function priceOf(code) { return D.prices.filter(function (p) { return p.code === code; })[0] || { name: code, price: 0 }; }
  function totalOf(items) { return items.reduce(function (s, it) { return s + priceOf(it.code).price * it.qty; }, 0); }
  function itemsText(items) { return items.map(function (it) { var p = priceOf(it.code); return (it.qty > 1 ? it.qty + ' × ' : '') + p.name.replace(/ \(per .*\)/, '').replace(/, up to 1,000 gal/, ''); }).join(', '); }
  function routeDays(county) { return (S.settings.routeDays[county] || []).slice().sort(); }
  function routeShort(county) { var d = routeDays(county); return d.length ? d.map(function (x) { return DOW[x]; }).join('/') : 'no route day set'; }
  function countiesOn(dow) { return Object.keys(S.settings.routeDays).filter(function (c) { return S.settings.routeDays[c].indexOf(dow) > -1; }); }
  function truck(id) { return D.trucks.filter(function (t) { return t.id === id; })[0] || D.trucks[0]; }
  function truckFor(county) { return D.trucks.filter(function (t) { return t.counties.indexOf(county) > -1; })[0] || D.trucks[0]; }
  function routeDates(county, n) {
    var out = [], k = today(), days = routeDays(county);
    if (!days.length) days = [1, 2, 3, 4, 5];
    for (var i = 1; i <= 35 && out.length < n; i++) { var d = addDays(k, i); if (days.indexOf(pk(d).getDay()) > -1) out.push(d); }
    return out;
  }
  function jobsOn(k, truckId) { return S.jobs.filter(function (j) { return j.date === k && (!truckId || j.truck === truckId); }); }

  /* ---------------- derived lists + counts ---------------- */
  function openInq() { return S.inquiries.filter(function (i) { return i.status === 'new'; }); }
  function pendingQ() { return S.quotes.filter(function (q) { return q.status === 'pending'; }); }
  function approvedQ() { return S.quotes.filter(function (q) { return q.status === 'approved'; }); }
  function todaysJobs() { var t = today(); return S.jobs.filter(function (j) { return j.date === t; }); }
  function openEm() { return S.emergencies.filter(function (e) { return e.status !== 'resolved'; }).sort(function (a, b) { return Date.parse(a.at) - Date.parse(b.at); }); }
  function completedWeek() { var t = today(), from = addDays(t, -7); return S.jobs.filter(function (j) { return j.status === 'done' && j.date >= from && j.date <= t; }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }); }
  function unpaid() { return S.invoices.filter(function (i) { return i.status === 'unpaid'; }).sort(function (a, b) { return a.issued < b.issued ? -1 : 1; }); }
  function invAge(i) { return diff(i.issued, today()); }
  function bucketOf(age) { return age <= 15 ? 1 : age <= 30 ? 2 : age <= 60 ? 3 : 4; }
  var BUCKETS = ['', '0–15 days', '16–30 days', '31–60 days', '60+ days'];
  function maintList() {
    var t = today(), busy = {};
    S.jobs.forEach(function (j) { if (j.date >= t && j.status !== 'done') busy[j.customerId] = 1; });
    S.quotes.forEach(function (q) { if (q.status === 'approved') busy[q.customerId] = 1; });
    S.inquiries.forEach(function (i) { if (i.status === 'new' && i.customerId) busy[i.customerId] = 1; });
    return S.customers.filter(function (c) { return c.due && !c.commercial && !busy[c.id] && diff(t, c.due) <= 60; })
      .sort(function (a, b) { return a.due < b.due ? -1 : 1; });
  }
  function weekJobs() { var mon = weekStart(0); return S.jobs.filter(function (j) { return j.date >= mon && j.date <= addDays(mon, 5); }); }
  function weekStart(off) { var d = new Date(); d.setHours(0, 0, 0, 0); var dow = d.getDay(); d.setDate(d.getDate() - (dow === 0 ? 6 : dow - 1) + off * 7); return dk(d); }
  function counts() {
    return {
      inquiries: openInq().length, pending: pendingQ().length, approved: approvedQ().length,
      today: todaysJobs().filter(function (j) { return j.status !== 'done'; }).length,
      emergencies: openEm().length, completed: completedWeek().length, invoices: unpaid().length,
      maintenance: maintList().length, schedule: weekJobs().filter(function (j) { return j.status !== 'done'; }).length
    };
  }

  /* ---------------- events: activity, notifications, toasts ---------------- */
  function logAct(kind, text, route) { S.activity.unshift({ at: nowISO(), kind: kind, text: text, route: route || '' }); S.activity = S.activity.slice(0, 60); }
  function notify(kind, text, route) {
    S.notifications.unshift({ id: 'N' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: nowISO(), kind: kind, text: text, route: route, read: false });
    S.notifications = S.notifications.slice(0, 40);
    var b = $('#bell'); if (b) { b.classList.remove('is-ring'); void b.offsetWidth; b.classList.add('is-ring'); }
  }
  function toast(msg, opt) {
    opt = opt || {};
    var t = document.createElement('div');
    t.className = 'toast' + (opt.warn ? ' toast--warn' : '');
    t.innerHTML = icon(opt.warn ? 'alert' : 'check') + '<span>' + msg + '</span>' +
      (opt.link ? '<a href="' + esc(opt.link[0]) + '">' + esc(opt.link[1]) + '</a>' : '') + (opt.undo ? '<button type="button">Undo</button>' : '');
    if (opt.undo) t.querySelector('button').addEventListener('click', function () { opt.undo(); t.remove(); });
    t.addEventListener('click', function (e) { if (e.target.tagName === 'A') t.remove(); });
    var box = $('#toasts'); box.appendChild(t);
    while (box.children.length > 3) box.removeChild(box.firstChild);
    setTimeout(function () { t.classList.add('is-out'); setTimeout(function () { t.remove(); }, 220); }, opt.ms || 4200);
  }
  function commit() { save(); render(false); }

  /* ---------------- website leads (read-only from lf_inbox) ---------------- */
  function matchCustomer(l) {
    var p = digits(l.phone);
    if (p) for (var i = 0; i < S.customers.length; i++) if (digits(S.customers[i].phone) === p) return S.customers[i];
    var a = String(l.address || ''), parts = a.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    var one = parts.length === 1 && D.townCounty[parts[0].replace(/\b\w/g, function (x) { return x.toUpperCase(); })];
    var c = { id: nextId('C', S.customers, 100), name: l.name || 'Website visitor', street: one ? '' : parts[0] || '', town: one ? parts[0] : parts.length > 1 ? parts[parts.length - 1] : '',
      county: (l.area && l.area.county) || '', phone: l.phone || '', email: l.email || '', tank: null, household: null, interval: 3,
      lastPumped: null, due: null, optOut: false, bounced: false, commercial: /grease/i.test(l.need || ''), realtor: /realtor/i.test(l.source || ''), outside: l.area && l.area.status === 'out', contact: '', reminded: null, web: true };
    S.customers.push(c);
    return c;
  }
  function symptomsFrom(l) {
    var t = (l.notes || l.message || '').trim();
    var out = ['Sewage backing up (website form)'];
    if (t) out.push(t.length > 90 ? t.slice(0, 88) + '…' : t);
    return out;
  }
  function syncWeb(live) {
    var arr;
    try { arr = JSON.parse(localStorage.getItem(INBOX)) || []; } catch (e) { arr = []; }
    if (!Array.isArray(arr)) return 0;
    var added = [];
    arr.forEach(function (l) {
      if (!l || !l.id || S.inquiries.some(function (i) { return i.id === l.id; })) return;
      var c = matchCustomer(l);
      var inq = { id: l.id, at: l.at || nowISO(), channel: l.channel || 'website', name: l.name || c.name || 'Website visitor', phone: l.phone || '', email: l.email || '',
        address: l.address || '', need: l.need || '', lastPumped: l.lastPumped || '', notes: l.notes || '', message: l.message || '', slot: l.slot || '',
        pref: l.pref || 'text', source: l.source || '', area: l.area || { status: 'unknown' }, qual: l.qual || { tier: 'warm', score: 0, reasons: [] },
        summary: l.summary || '', duplicateOf: l.duplicateOf || null, dueEstimate: l.dueEstimate || '', customerId: c.id, status: 'new', web: true, timeline: [] };
      S.inquiries.push(inq); added.push(inq);
      if (inq.need === 'emergency') {
        S.emergencies.push({ id: 'E-' + l.id, at: inq.at, customerId: c.id, channel: inq.channel, symptoms: symptomsFrom(inq), notes: '', status: 'waiting', truck: null, eta: null, texted: false, web: true });
        notify('emergency', 'New emergency from the website: ' + inq.name, '#/emergencies');
        logAct('emergency', 'Website emergency request from ' + inq.name, '#/emergencies');
      } else {
        notify('lead', 'New website lead: ' + inq.name + ' · ' + inq.qual.tier, '#/inquiries?id=' + inq.id);
        logAct('lead', 'Website lead from ' + inq.name + ' via ' + inq.channel + ' · ' + inq.qual.tier, '#/inquiries?id=' + inq.id);
      }
    });
    if (added.length) {
      save();
      if (live) toast('New from the website: <b>' + esc(added[added.length - 1].name) + '</b>' + (added.length > 1 ? ' and ' + (added.length - 1) + ' more' : ''), { link: ['#/inquiries?id=' + added[added.length - 1].id, 'Open'] });
    }
    return added.length;
  }

  /* ---------------- nav ---------------- */
  var NAV = [
    { r: '/', label: 'Overview', ico: 'home' },
    { group: 'Owner Dashboard' },
    { r: '/inquiries', label: 'New Inquiries', ico: 'inbox', k: 'inquiries' },
    { r: '/quotes/pending', label: 'Pending Quotes', ico: 'quote', k: 'pending' },
    { r: '/quotes/approved', label: 'Approved Quotes', ico: 'approved', k: 'approved' },
    { r: '/jobs/today', label: 'Today\'s Jobs', ico: 'truck', k: 'today' },
    { r: '/emergencies', label: 'Emergency Requests', ico: 'alert', k: 'emergencies', hot: true },
    { r: '/jobs/completed', label: 'Completed Jobs', ico: 'done', k: 'completed' },
    { r: '/invoices', label: 'Pending Invoices', ico: 'invoice', k: 'invoices' },
    { r: '/maintenance', label: 'Upcoming Maintenance', ico: 'maint', k: 'maintenance' },
    { group: 'Office' },
    { r: '/schedule', label: 'Schedule', ico: 'calendar', k: 'schedule' },
    { r: '/settings', label: 'Settings', ico: 'settings' }
  ];
  function renderNav(path) {
    var c = counts();
    var tips = { inquiries: 'open', pending: 'waiting on the customer', approved: 'to schedule', today: 'still to do today', emergencies: 'waiting', completed: 'this week', invoices: 'unpaid', maintenance: 'due in 60 days', schedule: 'open jobs this week', settings: 'counties on the route' };
    $('#nav').innerHTML = NAV.map(function (n) {
      if (n.group) return '<div class="nav__group">' + n.group + '</div>';
      var v = n.k ? c[n.k] : null;
      var badge = v == null ? '' : '<span class="nav__n' + (n.hot && v ? ' nav__n--hot' : '') + (!v ? ' nav__n--zero' : '') + '" title="' + v + ' ' + tips[n.k] + '">' + v + '</span>';
      return '<a class="nav__a" href="#' + n.r + '" title="' + esc(n.label) + '"' + (path === n.r ? ' aria-current="page"' : '') + ' data-route="' + n.r + '">' +
        icon(n.ico) + '<span class="nav__lbl">' + esc(n.label) + '</span>' + badge + '</a>';
    }).join('');
    var unread = S.notifications.filter(function (x) { return !x.read; }).length, bn = $('#belln');
    bn.hidden = !unread; bn.textContent = unread;
    $('#bell').setAttribute('aria-label', 'Notifications' + (unread ? ', ' + unread + ' unread' : ''));
  }

  /* ---------------- router ---------------- */
  function parseHash() {
    var h = location.hash.replace(/^#/, '') || '/', i = h.indexOf('?'), q = {};
    var path = i > -1 ? h.slice(0, i) : h;
    if (i > -1) h.slice(i + 1).split('&').forEach(function (kv) { if (!kv) return; var p = kv.split('='); q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); });
    if (path.length > 1) path = path.replace(/\/$/, '');
    return { path: path || '/', q: q };
  }
  function go(h) { if (location.hash === h) render(true); else location.hash = h; }
  var SCREENS = {};
  var TITLES = { '/': 'Overview', '/inquiries': 'New Inquiries', '/quotes/pending': 'Pending Quotes', '/quotes/approved': 'Approved Quotes', '/jobs/today': 'Today\'s Jobs',
    '/emergencies': 'Emergency Requests', '/jobs/completed': 'Completed Jobs', '/invoices': 'Pending Invoices', '/maintenance': 'Upcoming Maintenance', '/schedule': 'Schedule', '/settings': 'Settings' };
  var lastPath = null;
  function render(navigated) {
    var r = parseHash();
    if (!SCREENS[r.path]) r.path = '/';
    if (navigated && r.path !== lastPath) { UI.picker = null; UI.noteOpen = null; UI.lateOpen = null; }
    if (navigated && r.q.id) applyFocus(r.path, r.q.id);
    var y = window.scrollY;
    view.innerHTML = SCREENS[r.path](r.q);
    renderNav(r.path);
    document.title = TITLES[r.path] + ' · Laurel Fork Office (prototype)';
    if (navigated) {
      window.scrollTo(0, 0);
      if (r.q.id) { var el = view.querySelector('[data-id="' + r.q.id + '"]'); if (el) { el.classList.add('flash'); el.scrollIntoView({ block: 'center' }); } }
      if (r.path !== lastPath && !Tour.on) view.focus({ preventScroll: true });
    } else window.scrollTo(0, y);
    lastPath = r.path;
    if (Tour.on) view.classList.add('is-tour'); else view.classList.remove('is-tour');
    tickTimers();
  }
  function applyFocus(path, id) {
    if (path === '/inquiries') { UI.inq = id; UI.inqPicked = true; var x = S.inquiries.filter(function (i) { return i.id === id; })[0]; if (x && x.status !== 'new') UI.showHandled = true; UI.tier = 'all'; UI.channel = 'all'; }
    if (path === '/quotes/pending') UI.quote = id;
    if (path === '/schedule') { var j = S.jobs.filter(function (x) { return x.id === id; })[0]; if (j) UI.week = Math.floor(diff(weekStart(0), j.date) / 7); }
  }

  /* ---------------- shared screen parts ---------------- */
  function head(title, lede, crumb, right) {
    return '<div class="scr-head"><div>' + (crumb ? '<div class="crumb">' + crumb + '</div>' : '') + '<h1>' + title + '</h1><p class="lede">' + lede + '</p></div>' +
      (right ? '<div class="btns">' + right + '</div>' : '') + '</div>';
  }
  function crumb(n) { return 'Owner Dashboard · ' + n + ' of 8'; }
  function valueLine(html, ico) { return '<div class="value">' + icon(ico || 'dollar') + '<span>' + html + '</span><span class="demo" title="Worked out from the demo data. Real numbers come from your own jobs.">Demo figures</span></div>'; }
  function empty(ico, title, text, btns) { return '<div class="empty enter"><div class="empty__art">' + icon(ico) + '</div><h3>' + title + '</h3><p>' + text + '</p>' + (btns ? '<div class="btns">' + btns + '</div>' : '') + '</div>'; }
  function whoCell(c, sub) { return '<button class="who who__link" type="button" data-act="customer" data-id="' + c.id + '">' + ava(c.name, 'ava--sm') + '<span><b>' + esc(c.name) + '</b><small>' + esc(sub != null ? sub : addrOf(c)) + '</small></span></button>'; }
  function tierPill(t) { return '<span class="pill pill--' + t + '"><span class="tier-dot" style="background:currentColor"></span>' + t.charAt(0).toUpperCase() + t.slice(1) + '</span>'; }
  function flags(c) {
    var f = [];
    if (c.optOut) f.push('<span class="pill pill--bad" title="Replied STOP. Use email or a call.">' + icon('sms') + 'Opted out of texts</span>');
    if (c.bounced) f.push('<span class="pill pill--bad" title="Last email bounced">' + icon('mail') + 'Email bounced</span>');
    if (c.commercial) f.push('<span class="pill pill--line">Commercial</span>');
    if (c.realtor) f.push('<span class="pill pill--line">Realtor</span>');
    return f.join(' ');
  }
  var CH = { 'quote form': ['form', 'Quote form'], 'booking calendar': ['calendar', 'Booking calendar'], 'Darlene chat': ['chat', 'Darlene chat'], 'phone call': ['phone', 'Phone call'],
    'reminder': ['remind', 'Reminder sign-up'], 'Facebook': ['fb', 'Facebook'], 'emergency call-back': ['alert', 'Emergency call-back'], 'contact form': ['mail', 'Contact form'] };
  function chIcon(ch, need) { var c = CH[ch] || ['web', ch || 'Website']; return '<span class="ch ch--' + (need === 'emergency' ? 'emergency' : esc(ch || '').replace(/\s/g, '')) + '" title="' + esc(c[1]) + '">' + icon(c[0]) + '</span>'; }
  function chName(ch) { return (CH[ch] || [0, ch || 'Website'])[1]; }
  function areaLine(inq) {
    var a = inq.area || {};
    if (a.status === 'in') return '<span class="pill pill--ok">' + icon('pin') + esc(a.county) + ' · runs ' + routeShort(a.county) + '</span>';
    if (a.status === 'nearby') return '<span class="pill pill--soon">' + icon('pin') + 'Just outside the usual run: check with Ray</span>';
    if (a.status === 'out') return '<span class="pill pill--bad">' + icon('pin') + 'Outside area: refer out</span>';
    return '<span class="pill pill--muted">' + icon('pin') + 'No address yet</span>';
  }

  /* ---------------- message previews (phone frame / email) ---------------- */
  function segInfo(t) { var n = t.length, seg = n <= 160 ? 1 : Math.ceil(n / 153); return n + ' characters · ' + plural(seg, 'text segment'); }
  function phoneHtml(c, msgs, note) {
    return '<div><div class="phone"><div class="phone__screen"><div class="phone__bar">' + ava(c.name) + '<b>' + esc(c.name) + '</b><span>' + esc(c.phone || 'no mobile on file') + '</span></div>' +
      '<div class="phone__msgs"><div class="phone__time">Today ' + fmtTime(nowISO()) + '</div>' +
      msgs.map(function (m) { return '<div class="bub bub--' + (m.in ? 'in' : 'out') + '"' + (m.live ? ' data-live' : '') + '>' + esc(m.t) + '</div>'; }).join('') +
      '</div></div></div>' + (note ? '<p class="segcount">' + note + '</p>' : '') + '</div>';
  }
  function emailHtml(c, subject, bodyHtml) {
    return '<div class="email"><div class="email__meta"><b>To:</b> ' + esc(c.email || 'no email on file') + (c.bounced ? ' <span class="pill pill--bad">bounced last time</span>' : '') +
      '<br><b>From:</b> Laurel Fork Septic &lt;' + esc(S.settings.business.email) + '&gt;<br><b>Subject:</b> ' + esc(subject) + '</div>' +
      '<div class="email__brand"><img src="../assets/img/logo.svg" alt="">Laurel Fork Septic</div><div class="email__body">' + bodyHtml + '</div></div>';
  }
  /* opts: { title, sub, c, text, editable, email:{subject, html}, sendLabel, onSend(text, channel), reply } */
  var Modal = { onSend: null, onClose: null };
  function openModal(html, cls) {
    var box = $('#modalBox'); box.className = 'modal__box' + (cls ? ' ' + cls : ''); box.innerHTML = html;
    $('#modal').hidden = false; document.body.style.overflow = 'hidden';
    var f = box.querySelector('textarea, [data-autofocus], .btn--primary'); if (f) setTimeout(function () { f.focus(); }, 30);
  }
  function closeModal() { $('#modal').hidden = true; document.body.style.overflow = ''; Modal.onSend = null; }
  function modalHead(t, sub) { return '<div class="modal__head"><div><h2 id="modalTitle">' + t + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '</div><button class="icon-btn" type="button" data-act="modal-close" aria-label="Close">' + icon('x') + '</button></div>'; }
  function sendModal(o) {
    var c = o.c, canText = !c.optOut && c.phone, canEmail = c.email && !c.bounced;
    var channel = canText ? (o.email && canEmail ? 'text + email' : 'text') : (canEmail ? 'email' : 'none');
    var left = canText ? phoneHtml(c, [{ t: o.text, live: true }].concat(o.reply ? [{ t: o.reply, in: true }] : []), '<span id="segc">' + segInfo(o.text) + '</span>' + (o.replyNote ? '<br>' + o.replyNote : ''))
      : '<div><div class="banner banner--bad" style="margin:0 0 12px">' + icon('sms') + '<div><b>' + esc(first(c.name)) + ' opted out of texts.</b> This goes by email only' + (canEmail ? '.' : ', and there\'s no working email: call instead.') + '</div></div></div>';
    var right = '';
    if (canText && o.editable) right += '<label class="fld">Message<textarea class="ta" id="msgText" rows="6">' + esc(o.text) + '</textarea></label><p class="muted" style="font-size:12.5px;margin-top:8px">Merge fields are filled in from the customer record. Replies come back to the office inbox.</p>';
    if (o.email) right += (right ? '<div style="height:14px"></div>' : '') + emailHtml(c, o.email.subject, o.email.html);
    if (!canEmail && c.bounced && canText) right += '<div class="banner banner--bad" style="margin-top:12px">' + icon('mail') + '<div>The last email to ' + esc(c.email) + ' bounced, so this goes by text only.</div></div>';
    var solo = !right;
    openModal(modalHead(o.title, o.sub || ('To ' + esc(c.name) + (c.phone ? ' · ' + esc(c.phone) : ''))) +
      '<div class="modal__body"><div class="preview' + (solo ? ' preview--solo' : '') + '">' + left + (right ? '<div>' + right + '</div>' : '') + '</div></div>' +
      '<div class="modal__foot"><span class="sp">Prototype: nothing is really sent.</span><button class="btn" type="button" data-act="modal-close">Cancel</button>' +
      '<button class="btn btn--primary" type="button" data-act="modal-send"' + (channel === 'none' ? ' disabled' : '') + '>' + icon('send') + esc(o.sendLabel || ('Send by ' + channel)) + '</button></div>', solo ? 'is-narrow' : '');
    Modal.onSend = function () { var t = $('#msgText'); o.onSend(t ? t.value : o.text, channel); };
    var ta = $('#msgText');
    if (ta) ta.addEventListener('input', function () { var b = $('[data-live]'); if (b) b.textContent = ta.value; var s = $('#segc'); if (s) s.textContent = segInfo(ta.value); });
  }

  /* ================================================================
     OVERVIEW
     ================================================================ */
  SCREENS['/'] = function () {
    var c = counts(), t = today(), now = new Date(), hr = now.getHours();
    var greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';
    var dateTxt = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
    var routeC = countiesOn(now.getDay());
    var inqToday = openInq().filter(function (i) { return keyOf(i.at) === t; });
    var hot = openInq().filter(function (i) { return i.qual.tier === 'hot'; }).length;
    var pq = pendingQ(), pqVal = pq.reduce(function (s, q) { return s + totalOf(q.items); }, 0);
    var tj = todaysJobs(), tjDone = tj.filter(function (j) { return j.status === 'done'; }).length;
    var up = unpaid(), upVal = up.reduce(function (s, i) { return s + i.amount; }, 0), over30 = up.filter(function (i) { return invAge(i) > 30; }).length;
    var ml = maintList(), mOver = ml.filter(function (m) { return m.due < t; }).length;
    var em = openEm();

    var h = '<div class="hello"><div><h1>' + greet + ', Karen</h1><p>' + esc(dateTxt) + ' · ' + (routeC.length ? routeC.join(' and ') + ' route day' : 'No county route today') + ' · 3 trucks out</p></div>' +
      '<div class="btns"><a class="btn" href="#/schedule">' + icon('calendar') + 'This week</a><button class="btn btn--primary" type="button" data-act="tour-start">' + icon('play') + 'Take the tour</button></div></div>';
    if (em.length) {
      var longest = Math.round((Date.now() - Date.parse(em[0].at)) / 60000);
      h += '<a class="banner banner--bad" href="#/emergencies" style="margin:0 0 16px;text-decoration:none">' + icon('alert') + '<div><b>' + plural(em.length, 'emergency', 'emergencies') + ' open.</b> ' + esc(cust(em[0].customerId).name) + ' has been waiting <span data-since="' + em[0].at + '" data-fmt="words">' + longest + ' min</span>.</div><span class="btn btn--sm btn--primary">Open</span></a>';
    }
    function kpi(route, ico, lbl, val, sub, alert) { return '<a class="card kpi' + (alert ? ' kpi--alert' : '') + '" href="#' + route + '"><span class="kpi__lbl">' + icon(ico) + lbl + '</span><span class="kpi__val">' + val + '</span><span class="kpi__sub">' + sub + '</span></a>'; }
    h += '<div class="kpis">' +
      kpi('/inquiries', 'inbox', 'New inquiries today', inqToday.length, '<b>' + hot + ' hot</b> · ' + c.inquiries + ' open in total') +
      kpi('/quotes/pending', 'quote', 'Quotes awaiting reply', pq.length, 'worth <b>' + money(pqVal) + '</b>') +
      kpi('/jobs/today', 'truck', 'Jobs today', tj.length, '<b>' + tjDone + ' done</b> · ' + (tj.length - tjDone) + ' to go') +
      kpi('/invoices', 'invoice', 'Outstanding invoices', money(upVal), plural(up.length, 'invoice') + ' · <b>' + over30 + ' over 30 days</b>', over30 > 0) +
      kpi('/maintenance', 'maint', 'Tanks due in 60 days', ml.length, '<b>' + mOver + ' overdue</b> · ≈ ' + money(ml.length * 395) + ' of work') +
      '</div>';

    // one card per Owner Dashboard section
    function sec(route, ico, title, n, rows, emptyTxt, hotIco) {
      return '<div class="card sec"><div class="sec__head"><span class="sec__ico' + (hotIco ? ' sec__ico--hot' : '') + '">' + icon(ico) + '</span><h3>' + title + '</h3><span class="sec__n">' + n + '</span></div>' +
        (rows.length ? '<ul class="sec__rows">' + rows.slice(0, 3).map(function (r) { return '<li><span>' + r[0] + '</span>' + (r[1] || '') + '</li>'; }).join('') + '</ul>' : '<div class="sec__empty">' + emptyTxt + '</div>') +
        '<a class="sec__open" href="#' + route + '">Open ' + title + icon('arrow') + '</a></div>';
    }
    var oi = openInq().sort(function (a, b) { return Date.parse(b.at) - Date.parse(a.at); });
    var secs = [
      sec('/inquiries', 'inbox', 'New Inquiries', c.inquiries, oi.map(function (i) { return [esc(i.name), tierPill(i.qual.tier) + ' <span class="muted">' + ago(i.at) + '</span>']; }), 'Inbox zero. Nice.'),
      sec('/quotes/pending', 'quote', 'Pending Quotes', c.pending, pq.slice().sort(function (a, b) { return a.created < b.created ? -1 : 1; }).map(function (q) { return [esc(cust(q.customerId).name), '<span class="muted num">' + money(totalOf(q.items)) + ' · ' + diff(keyOf(q.created), t) + 'd</span>']; }), 'No quotes waiting on customers.'),
      sec('/quotes/approved', 'approved', 'Approved Quotes', c.approved, approvedQ().map(function (q) { var cu = cust(q.customerId); return [esc(cu.name), '<span class="muted">' + esc(cu.county) + ' · ' + money(totalOf(q.items)) + '</span>']; }), 'Everything accepted is scheduled.'),
      sec('/jobs/today', 'truck', 'Today\'s Jobs', c.today, tj.filter(function (j) { return j.status !== 'done'; }).map(function (j) { return [esc(j.window) + ' · ' + esc(cust(j.customerId).name), '<span class="muted">' + truck(j.truck).name + '</span>']; }), 'All of today\'s jobs are done.'),
      sec('/emergencies', 'alert', 'Emergency Requests', c.emergencies, em.map(function (e) { var cu = cust(e.customerId); return [esc(cu.name) + (cu.town ? ' · ' + esc(cu.town) : ''), '<span class="pill pill--hot"><span data-since="' + e.at + '">' + waitTxt(e.at) + '</span></span>']; }), 'No emergencies right now.', em.length > 0),
      sec('/jobs/completed', 'done', 'Completed Jobs', c.completed, completedWeek().map(function (j) { return [esc(cust(j.customerId).name), '<span class="muted num">' + num(j.gallons || 0) + ' gal · ' + fmtShort(j.date) + '</span>']; }), 'Nothing finished yet this week.'),
      sec('/invoices', 'invoice', 'Pending Invoices', c.invoices, up.map(function (i) { return [esc(cust(i.customerId).name), '<span class="muted num">' + money(i.amount) + ' · ' + invAge(i) + 'd</span>']; }), 'All paid up.'),
      sec('/maintenance', 'maint', 'Upcoming Maintenance', c.maintenance, ml.map(function (m) { var d = diff(t, m.due); return [esc(m.name), d < 0 ? '<span class="pill pill--overdue">' + -d + 'd overdue</span>' : '<span class="pill pill--soon">in ' + d + 'd</span>']; }), 'Nobody is due in the next 60 days.')
    ];
    h += '<div class="ov-grid"><div><h2 class="sec-title">Owner Dashboard</h2><div class="secs">' + secs.join('') + '</div></div><div class="ov-side">';

    // today's route
    h += '<div class="card"><div class="card__head"><h2>Today\'s route</h2><span class="sp"></span><a class="linkbtn" href="#/jobs/today">Open</a></div><div class="card__body">' +
      D.trucks.map(function (tr) {
        var js = jobsOn(t, tr.id), dn = js.filter(function (j) { return j.status === 'done'; }).length, nx = js.filter(function (j) { return j.status !== 'done'; })[0];
        return '<div class="route-row">' + '<span class="ava ava--pine" aria-hidden="true">' + tr.id.replace('T', '') + '</span><div class="route-row__main"><b>' + tr.name + ' · ' + tr.driver + '</b><small>' + tr.side + ' · ' +
          (nx ? 'next: ' + esc(cust(nx.customerId).name) + ' ' + esc(nx.window) : js.length ? 'route finished' : 'no jobs') + '</small><div class="meter" role="img" aria-label="' + dn + ' of ' + js.length + ' done"><i style="width:' + (js.length ? dn / js.length * 100 : 0) + '%"></i></div></div><span class="num" style="font-weight:600">' + dn + '/' + js.length + '</span></div>';
      }).join('') + '</div></div>';

    // chart
    h += '<div class="card"><div class="card__head"><h2>Pump-outs per week</h2><span class="sp"></span><small>last 12 weeks</small></div><div class="card__body">' + weeklyChart() + '</div></div>';

    // activity
    h += '<div class="card"><div class="card__head"><h2>Activity</h2><span class="sp"></span><small>newest first</small></div><div class="card__body"><ul class="feed">' +
      S.activity.slice(0, 8).map(function (a) {
        var ic = { lead: 'inbox', emergency: 'alert', quote: 'quote', job: 'truck', invoice: 'invoice', reminder: 'remind', note: 'note' }[a.kind] || 'check';
        return '<li><span class="feed__dot feed__dot--' + a.kind + '">' + icon(ic) + '</span><div>' + (a.route ? '<a href="' + esc(a.route) + '">' + esc(a.text) + '</a>' : esc(a.text)) + '<small>' + ago(a.at) + '</small></div></li>';
      }).join('') + '</ul></div></div>';
    h += '</div></div>';
    return h;
  };

  function weeklyChart() {
    var data = D.weekly, W = 340, H = 170, L = 30, R = 8, T = 18, B = 24, pw = W - L - R, ph = H - T - B;
    var max = Math.ceil(Math.max.apply(null, data) / 10) * 10, band = pw / data.length, bw = Math.min(16, band * 0.62);
    var mon = weekStart(-data.length);
    var labels = data.map(function (_, i) { return fmtShort(addDays(mon, i * 7)); });
    var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Pump-outs per week for the last 12 weeks, from ' + data[0] + ' to ' + data[data.length - 1] + '">';
    [0, max / 2, max].forEach(function (v) { var y = T + ph - v / max * ph; s += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '"/><text class="axis" x="' + (L - 6) + '" y="' + (y + 4) + '" text-anchor="end">' + v + '</text>'; });
    data.forEach(function (v, i) {
      var x = L + i * band + (band - bw) / 2, h = v / max * ph, y = T + ph - h, r = 4;
      s += '<rect class="hit" x="' + (L + i * band) + '" y="' + T + '" width="' + band + '" height="' + ph + '" tabindex="0" data-tip="' + v + ' pump-outs|week of ' + labels[i] + '" aria-label="Week of ' + labels[i] + ': ' + v + ' pump-outs"/>';
      s += '<path class="bar" d="M' + x + ',' + (T + ph) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'H' + (x + bw - r) + 'Q' + (x + bw) + ',' + y + ' ' + (x + bw) + ',' + (y + r) + 'V' + (T + ph) + 'Z"/>';
      if (i === data.length - 1) s += '<text class="lbl" x="' + (x + bw / 2) + '" y="' + (y - 6) + '" text-anchor="middle">' + v + '</text>';
    });
    [0, 6, 11].forEach(function (i) { s += '<text class="axis" x="' + (L + i * band + band / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + labels[i] + '</text>'; });
    s += '</svg>';
    var total = data.reduce(function (a, b) { return a + b; }, 0), avg = Math.round(total / data.length);
    var tbl = UI.chartTable ? '<table class="mini-tbl"><thead><tr><th>Week of</th><th>Pump-outs</th></tr></thead><tbody>' + data.map(function (v, i) { return '<tr><td>' + labels[i] + '</td><td>' + v + '</td></tr>'; }).join('') + '</tbody></table>' : '';
    return '<div class="chart">' + s + '</div><div class="chart__foot"><span>' + total + ' in 12 weeks · about ' + avg + ' a week <span class="demo">Demo figures</span></span><button class="linkbtn" type="button" data-act="chart-table">' + (UI.chartTable ? 'Hide table' : 'Show table') + '</button></div>' + tbl;
  }

  /* ================================================================
     1. NEW INQUIRIES
     ================================================================ */
  function estFor(i) {
    var n = (i.need || '').toLowerCase();
    if (n === 'emergency') return 545; if (/inspection/.test(n)) return 475; if (/riser/.test(n)) return 1015; if (/grease/.test(n)) return 555;
    if (/drainfield|odor|drain/.test(n)) return 620; if (i.channel === 'reminder') return 395; return 440;
  }
  SCREENS['/inquiries'] = function () {
    var all = S.inquiries.slice().sort(function (a, b) { if (!!a.web !== !!b.web) return a.web ? -1 : 1; return Date.parse(b.at) - Date.parse(a.at); });
    var open = all.filter(function (i) { return i.status === 'new'; });
    var list = all.filter(function (i) {
      if (!UI.showHandled && i.status !== 'new') return false;
      if (UI.tier !== 'all' && i.qual.tier !== UI.tier) return false;
      if (UI.channel !== 'all' && i.channel !== UI.channel) return false;
      return true;
    });
    var tc = { all: open.length, hot: 0, warm: 0, cold: 0 }; open.forEach(function (i) { tc[i.qual.tier] = (tc[i.qual.tier] || 0) + 1; });
    var est = open.reduce(function (s, i) { return s + (i.area.status === 'out' ? 0 : estFor(i)); }, 0);
    var webN = open.filter(function (i) { return i.web; }).length;
    var h = head('New Inquiries', 'Every call, form, chat and message in one inbox, sorted by how urgent and how likely to book.', crumb(1));
    h += valueLine('<b>' + plural(open.length, 'open lead') + '</b> worth about <b>' + money(est) + '</b> if booked · ' + tc.hot + ' hot ones on top · ' + (webN ? '<b>' + webN + ' from the website</b> in this browser' : 'website leads land here within seconds'), 'inbox');
    var channels = Object.keys(CH);
    h += '<div class="toolbar"><div class="chips" role="group" aria-label="Filter by tier">' + ['all', 'hot', 'warm', 'cold'].map(function (t) {
      return '<button class="chip" type="button" data-act="inq-tier" data-v="' + t + '" aria-pressed="' + (UI.tier === t) + '">' + (t === 'all' ? 'All' : t.charAt(0).toUpperCase() + t.slice(1)) + ' <span class="chip__n">' + (tc[t] || 0) + '</span></button>';
    }).join('') + '</div><select class="sel" data-change="inq-channel" aria-label="Filter by channel" style="width:auto"><option value="all">All channels</option>' +
      channels.map(function (c) { return '<option value="' + esc(c) + '"' + (UI.channel === c ? ' selected' : '') + '>' + chName(c) + '</option>'; }).join('') + '</select>' +
      '<span class="sp"></span><label class="switch"><input type="checkbox" data-change="inq-handled"' + (UI.showHandled ? ' checked' : '') + '><span class="switch__t"></span>Show handled</label></div>';

    if (!list.length) {
      return h + '<div class="card">' + empty('inbox', open.length ? 'Nothing matches that filter' : 'Inbox zero', open.length ? 'Try another tier or channel.' : 'Every inquiry has a quote, a referral or an answer. New calls, forms and chats will show up here.',
        open.length ? '<button class="btn" type="button" data-act="inq-tier" data-v="all">Clear filters</button>' : '<a class="btn" href="../index.html#quote">Try the website quote form</a>') + '</div>';
    }
    var sel = list.filter(function (i) { return i.id === UI.inq; })[0] || list[0];
    UI.inq = sel.id;
    h += '<div class="card inbox' + (UI.inqPicked ? ' has-sel' : '') + '"><div class="inbox__list" role="listbox" aria-label="Inquiries">' + list.map(function (i) {
      var st = i.status !== 'new' ? '<span class="pill pill--muted">' + { quoted: 'Quoted', lost: 'Lost', merged: 'Merged', referred: 'Referred out' }[i.status] + '</span>' : '';
      return '<button class="inbox__item' + (i.status !== 'new' ? ' is-done' : '') + '" type="button" role="option" data-act="inq-pick" data-id="' + i.id + '" aria-selected="' + (i.id === sel.id) + '">' + chIcon(i.channel, i.need) +
        '<span class="inbox__main"><span class="inbox__top"><b>' + esc(i.name) + '</b><time>' + ago(i.at) + '</time></span><span class="inbox__need">' + esc(i.need === 'emergency' ? 'Sewage backing up (emergency)' : i.need || i.message || chName(i.channel)) + '</span>' +
        '<span class="inbox__tags">' + tierPill(i.qual.tier) + (i.web ? '<span class="pill pill--web">' + icon('web') + 'From the website</span>' : '') + (i.duplicateOf && i.status === 'new' && dupTarget(i) !== false ? '<span class="pill pill--soon">Duplicate</span>' : '') +
        (i.area.status === 'out' ? '<span class="pill pill--muted">Outside area</span>' : '') + st + '</span></span></button>';
    }).join('') + '</div>' + inqDetail(sel) + '</div>';
    return h;
  };
  function dupTarget(i) {
    if (!i.duplicateOf) return null;
    var t = S.inquiries.filter(function (x) { return x.id === i.duplicateOf.id; })[0];
    if (t && t.status === 'merged') return false;
    return t || null;
  }
  function inqDetail(i) {
    var c = cust(i.customerId), t = dupTarget(i);
    var h = '<div class="detail" data-id="' + i.id + '"><button class="btn btn--sm back-list" type="button" data-act="inq-back">' + icon('left') + 'All inquiries</button>';
    h += '<div class="detail__head">' + ava(i.name, 'ava--lg') + '<div style="flex:1;min-width:0"><h2>' + esc(i.name) + '</h2><div class="detail__meta">' +
      '<span>' + icon((CH[i.channel] || ['web'])[0]) + chName(i.channel) + ' · ' + ago(i.at) + '</span>' + (i.phone ? '<span>' + icon('phone') + esc(i.phone) + '</span>' : '') +
      (i.email ? '<span>' + icon('mail') + esc(i.email) + '</span>' : '') + (i.address ? '<span>' + icon('pin') + esc(i.address) + '</span>' : '') + '</div>' +
      '<div class="reasons">' + tierPill(i.qual.tier) + areaLine(i) + (i.web ? '<span class="pill pill--web">' + icon('web') + 'From the website</span>' : '') + flags(c) + '</div>' +
      (i.qual.reasons && i.qual.reasons.length ? '<div class="reasons">' + i.qual.reasons.map(function (r) { return '<span class="reason">' + esc(r) + '</span>'; }).join('') + '</div>' : '') + '</div></div>';
    if (i.status === 'new' && i.duplicateOf && t !== false) {
      h += '<div class="banner banner--dup">' + icon('merge') + '<div><b>Possible duplicate.</b> Same phone as a ' + esc(chName(i.duplicateOf.channel)) + ' from ' + ago(i.duplicateOf.at) + (t ? ' (' + esc(t.name) + ')' : '') + '. Merge them so nobody calls twice.</div><button class="btn btn--sm btn--dark" type="button" data-act="inq-merge" data-id="' + i.id + '">' + icon('merge') + 'Merge</button></div>';
    }
    var dupOf = S.inquiries.filter(function (x) { return x.duplicateOf && x.duplicateOf.id === i.id && x.status === 'new'; })[0];
    if (i.status === 'new' && dupOf) h += '<div class="banner banner--dup">' + icon('merge') + '<div>This is the earlier contact from <b>' + esc(dupOf.name) + '</b>. Open the newer request to merge them.</div><button class="btn btn--sm" type="button" data-act="inq-pick" data-id="' + dupOf.id + '">Open</button></div>';
    if (i.deadline) { var dd = diff(today(), i.deadline); h += '<div class="banner banner--bad">' + icon('clock') + '<div><b>Closing ' + fmtDay(i.deadline) + ' · ' + plural(dd, 'day') + ' away.</b> The lender wants the septic letter 3 days before, so the inspection has to happen by ' + fmtDay(addDays(i.deadline, -3)) + '.</div></div>'; }
    if (i.area.status === 'out') h += '<div class="banner banner--out">' + icon('pin') + '<div>Outside the four counties we cover. Send a polite referral instead of a quote.</div>' + (i.status === 'new' ? '<button class="btn btn--sm" type="button" data-act="inq-refer" data-id="' + i.id + '">Send referral</button>' : '') + '</div>';
    if (i.status === 'merged') h += '<div class="banner banner--ok">' + icon('merge') + '<div>Merged into ' + esc(i.mergedInto || 'the newer request') + '.</div></div>';
    h += '<dl class="facts">' +
      '<div><dt>Needs</dt><dd>' + esc(i.need === 'emergency' ? 'Emergency: backing up' : i.need || (i.channel === 'reminder' ? 'Pump-out reminder' : 'Question')) + '</dd></div>' +
      '<div><dt>Last pumped</dt><dd>' + esc(i.lastPumped || (c.lastPumped ? mmyyyy(c.lastPumped) : 'Not given')) + '</dd></div>' +
      '<div><dt>Tank</dt><dd>' + (c.tank ? num(c.tank) + ' gal' + (c.household ? ' · ' + c.household + ' people' : '') : 'Unknown') + '</dd></div>' +
      '<div><dt>Asked for</dt><dd>' + esc(i.slot || 'No time picked') + '</dd></div>' +
      '<div><dt>Prefers</dt><dd>' + esc(i.pref ? i.pref.charAt(0).toUpperCase() + i.pref.slice(1) : 'Text') + '</dd></div>' +
      '<div><dt>Found us</dt><dd>' + esc(i.source || 'Not asked') + '</dd></div></dl>';
    if (i.notes || i.message) h += '<p class="quoteline">“' + esc(i.notes || i.message) + '”</p>';
    if (i.summary) h += '<div class="aibox"><div class="aibox__head"><span class="ai">' + icon('spark') + 'AI draft</span>Summary for the office · check before acting</div><p>' + esc(i.summary) + '</p></div>';
    if (i.status === 'new') {
      h += '<div class="actions-bar"><button class="btn" type="button" data-act="inq-call" data-id="' + i.id + '">' + icon('phone') + 'Call</button>' +
        '<button class="btn" type="button" data-act="inq-text" data-id="' + i.id + '">' + icon('sms') + 'Text</button>' +
        '<button class="btn btn--primary" type="button" data-act="inq-quote" data-id="' + i.id + '">' + icon('quote') + 'Draft quote</button>' +
        '<span style="flex:1"></span><button class="btn btn--quiet" type="button" data-act="inq-lost" data-id="' + i.id + '">Mark lost</button></div>';
    } else {
      h += '<div class="actions-bar"><span class="pill pill--muted">' + { quoted: 'Quote drafted', lost: 'Marked lost', merged: 'Merged', referred: 'Referred out' }[i.status] + '</span>' +
        (i.quoteId ? '<a class="btn btn--sm" href="#/quotes/pending?id=' + i.quoteId + '">Open quote ' + esc(i.quoteId) + '</a>' : '') +
        '<span style="flex:1"></span><button class="btn btn--sm btn--quiet" type="button" data-act="inq-reopen" data-id="' + i.id + '">Reopen</button></div>';
    }
    var tl = [{ at: i.at, text: '<b>Received</b> via ' + esc(chName(i.channel)) }].concat(i.timeline || []);
    h += '<ul class="timeline">' + tl.slice().reverse().map(function (e) { return '<li>' + e.text + ' · ' + ago(e.at) + '</li>'; }).join('') + '</ul>';
    return h + '</div>';
  }
  function inqById(id) { return S.inquiries.filter(function (i) { return i.id === id; })[0]; }
  function tl(obj, text) { (obj.timeline = obj.timeline || []).push({ at: nowISO(), text: text }); }

  var NEED_ITEMS = {
    'Routine pump-out': [[{ code: 'pump', qty: 1 }, { code: 'dig', qty: 2 }], 'Standard pump-out. Lids aren\'t marked as exposed, so the price includes digging to two lids; drop that line if the customer has risers.'],
    'Inspection for a home sale': [[{ code: 'inspect', qty: 1 }], 'Real-estate inspection with the pump-out included, and a written report for the lender. Book it at least 3 days before closing.'],
    'Slow drains / odor': [[{ code: 'pump', qty: 1 }, { code: 'camera', qty: 1 }], 'Odor and slow drains are usually a full tank or a clogged outlet. Camera and jetting while the tank is open avoids a second trip.'],
    'Drainfield problem': [[{ code: 'pump', qty: 1 }, { code: 'camera', qty: 1 }], 'A soggy field after flooding: pump the tank and camera the lines first to see if silt got in, before talking about field repairs.'],
    'Riser or lid install': [[{ code: 'riser', qty: 2 }, { code: 'pump', qty: 1 }], 'Two risers is typical for a two-compartment tank. Pumping while the lids are open is cheaper than coming back.'],
    'Grease trap (business)': [[{ code: 'grease', qty: 3 }], 'Three extra route visits through the holidays at the regular route price per visit.'],
    'emergency': [[{ code: 'pump', qty: 1 }, { code: 'afterhours', qty: 1 }], 'Emergency pump-out. The after-hours trip charge applies only outside office hours; remove it for a daytime call.']
  };
  function draftQuote(i) {
    var c = cust(i.customerId), pre = NEED_ITEMS[i.need] || [[{ code: 'pump', qty: 1 }], 'Standard pump-out for a 1,000 gal tank. Adjust once the tank size is confirmed.'];
    var items = JSON.parse(JSON.stringify(pre[0]));
    if (c.tank > 1000 && items.some(function (x) { return x.code === 'pump'; })) items.push({ code: 'extra500', qty: Math.ceil((c.tank - 1000) / 500) });
    var q = { id: nextId('Q', S.quotes, 2000), customerId: c.id, inquiryId: i.id, status: 'pending', created: nowISO(), items: items, ai: pre[1], sent: [], accepted: null, scheduled: null };
    S.quotes.push(q);
    i.status = 'quoted'; i.quoteId = q.id; tl(i, '<b>Quote ' + q.id + ' drafted</b> (' + money(totalOf(items)) + ')');
    logAct('quote', 'Quote ' + q.id + ' drafted for ' + c.name + ' · ' + money(totalOf(items)), '#/quotes/pending?id=' + q.id);
    return q;
  }

  /* ================================================================
     2. PENDING QUOTES
     ================================================================ */
  function lastSent(q) { return q.sent.length ? q.sent[q.sent.length - 1] : null; }
  SCREENS['/quotes/pending'] = function () {
    var list = pendingQ().sort(function (a, b) { return a.created < b.created ? -1 : 1; }), t = today();
    var val = list.reduce(function (s, q) { return s + totalOf(q.items); }, 0), stale = list.filter(function (q) { var l = lastSent(q); return !l || diff(keyOf(l.at), t) >= 3; }).length;
    var h = head('Pending Quotes', 'Quotes that are out with the customer. Build them from your price list, send by text and email, and nudge the ones going quiet.', crumb(2),
      '<a class="btn" href="#/inquiries">' + icon('inbox') + 'From an inquiry</a>');
    h += valueLine('<b>' + plural(list.length, 'quote') + ' out worth ' + money(val) + '</b> · ' + stale + ' haven\'t heard from us in 3+ days · last month, one-click resends won back <b>$2,140</b>');
    if (!list.length) return h + '<div class="card">' + empty('quote', 'No quotes waiting', 'Every quote has an answer. Draft the next one from a new inquiry.', '<a class="btn btn--primary" href="#/inquiries">Open New Inquiries</a>') + '</div>';
    var sel = list.filter(function (q) { return q.id === UI.quote; })[0] || list[0]; UI.quote = sel.id;
    h += '<div class="split"><div class="card"><div class="tbl-wrap"><table class="tbl tbl-cards"><thead><tr><th>Customer</th><th>Quote</th><th class="r">Age</th><th class="r">Value</th><th>Last sent</th></tr></thead><tbody>' +
      list.map(function (q) {
        var c = cust(q.customerId), age = diff(keyOf(q.created), t), l = lastSent(q);
        var st = !l ? '<span class="pill pill--soon">Draft · not sent</span>' : l.bounced ? '<span class="pill pill--bad">' + icon('mail') + 'Email bounced</span>' : '<span class="muted">' + ago(l.at) + ' · ' + esc(l.by) + '</span>';
        return '<tr class="qrow' + (q.id === sel.id ? ' is-sel' : '') + '" data-act="quote-pick" data-id="' + q.id + '"><td>' + '<span class="who">' + ava(c.name, 'ava--sm') + '<span><b>' + esc(c.name) + '</b><small>' + esc(c.town) + ' · ' + esc(c.county) + '</small></span></span></td>' +
          '<td data-l="Quote"><span class="num">' + q.id + '</span></td><td class="r" data-l="Age"><span class="age' + (age >= 7 ? ' age--old' : '') + '">' + age + ' days</span></td><td class="r num" data-l="Value"><b>' + money(totalOf(q.items)) + '</b></td><td data-l="Last sent">' + st + '</td></tr>';
      }).join('') + '</tbody></table></div></div>' + quoteBuilder(sel) + '</div>';
    return h;
  };
  function quoteBuilder(q) {
    var c = cust(q.customerId), l = lastSent(q), used = q.items.map(function (x) { return x.code; });
    var h = '<div class="card builder" data-id="' + q.id + '"><div class="builder__head"><div class="crumb">Quote ' + q.id + ' · created ' + ago(q.created) + '</div><h2>' + esc(c.name) + '</h2>' +
      '<div class="detail__meta"><span>' + icon('pin') + esc(addrOf(c)) + '</span><span>' + esc(c.county || 'County?') + (c.county ? ' · runs ' + routeShort(c.county) : '') + '</span></div>' + (flags(c) ? '<div class="reasons">' + flags(c) + '</div>' : '') + '</div><div class="builder__body">';
    if (l && l.bounced) h += '<div class="banner banner--bad" style="margin:0 0 12px">' + icon('mail') + '<div>The email to ' + esc(c.email) + ' bounced ' + ago(l.at) + '. Resend by text.</div></div>';
    h += '<table class="lines"><tbody>' + q.items.map(function (it, idx) {
      var p = priceOf(it.code);
      return '<tr><td>' + esc(p.name) + '<br><small class="muted">' + money(p.price) + ' each</small></td><td style="width:120px;text-align:right"><span class="qty"><button type="button" data-act="q-dec" data-i="' + idx + '" aria-label="Fewer">' + icon('minus') + '</button><span>' + it.qty + '</span><button type="button" data-act="q-inc" data-i="' + idx + '" aria-label="More">' + icon('plus') + '</button></span>' +
        '<button class="rm" type="button" data-act="q-rm" data-i="' + idx + '" aria-label="Remove line">' + icon('x') + '</button></td><td>' + money(p.price * it.qty) + '</td></tr>';
    }).join('') + '</tbody></table>';
    h += '<div class="addline"><select class="sel" id="addItem" aria-label="Add a line from the price list">' + D.prices.map(function (p) { return '<option value="' + p.code + '"' + (used.indexOf(p.code) > -1 ? ' disabled' : '') + '>' + esc(p.name) + ' · ' + money(p.price) + '</option>'; }).join('') + '</select><button class="btn" type="button" data-act="q-add">' + icon('plus') + 'Add</button></div>';
    h += '<div class="total"><span class="muted">Total</span><b>' + money(totalOf(q.items)) + '</b></div>';
    h += '<div class="aibox"><div class="aibox__head"><span class="ai">' + icon('spark') + 'AI draft</span>Why this price</div><p>' + esc(q.ai) + '</p></div>';
    h += '<div class="btns"><button class="btn btn--primary" type="button" data-act="q-send" data-id="' + q.id + '">' + icon('send') + (q.sent.length ? 'Resend' : 'Send') + '</button>' +
      '<button class="btn btn--dark" type="button" data-act="q-accept" data-id="' + q.id + '">' + icon('approved') + 'Customer accepted</button>' +
      '<button class="btn btn--quiet" type="button" data-act="q-lost" data-id="' + q.id + '">Mark lost</button></div>';
    h += '<p class="sentlog">' + (q.sent.length ? q.sent.map(function (s) { return 'Sent ' + ago(s.at) + ' by ' + esc(s.by) + (s.bounced ? ' (email bounced)' : ''); }).join(' · ') : 'Not sent yet.') + '</p>';
    return h + '</div></div>';
  }
  function quoteMsg(q) {
    var c = cust(q.customerId);
    return 'Hi ' + first(c.name) + ', here\'s your quote from Laurel Fork Septic for ' + c.street + ': ' + itemsText(q.items).toLowerCase() + ', ' + money(totalOf(q.items)) + ' total. View or accept: lfs.example.com/q/' + q.id + '. Reply YES to accept, or call ' + S.settings.business.phone + '.';
  }
  function quoteEmail(q) {
    var c = cust(q.customerId);
    return { subject: 'Your quote ' + q.id + ' from Laurel Fork Septic', html: '<p>Hi ' + esc(first(c.name)) + ',</p><p>Thanks for asking us. Here\'s the price for ' + esc(addrOf(c)) + ':</p><table>' +
      q.items.map(function (it) { var p = priceOf(it.code); return '<tr><td>' + (it.qty > 1 ? it.qty + ' × ' : '') + esc(p.name) + '</td><td>' + money(p.price * it.qty) + '</td></tr>'; }).join('') +
      '<tr><td><b>Total</b></td><td><b>' + money(totalOf(q.items)) + '</b></td></tr></table><p>' + esc(q.ai) + '</p><a class="email__cta" href="#" onclick="return false">Accept and pick a day</a><p>Karen Whitt, Laurel Fork Septic · ' + esc(S.settings.business.phone) + '</p>' };
  }
  function qById(id) { return S.quotes.filter(function (q) { return q.id === id; })[0]; }

  /* ================================================================
     3. APPROVED QUOTES (+ shared route-day picker)
     ================================================================ */
  SCREENS['/quotes/approved'] = function () {
    var list = approvedQ().sort(function (a, b) { return a.accepted < b.accepted ? -1 : 1; });
    var val = list.reduce(function (s, q) { return s + totalOf(q.items); }, 0);
    var h = head('Approved Quotes', 'Accepted work that doesn\'t have a date yet. Scheduling only offers the route days for that county, so each truck stays on its side.', crumb(3), '<a class="btn" href="#/schedule">' + icon('calendar') + 'Schedule</a>');
    h += valueLine('<b>' + plural(list.length, 'accepted job') + ' worth ' + money(val) + '</b> waiting for a date · booking on county route days saves about <b>40 miles of back-and-forth a week</b>', 'route');
    if (!list.length) return h + '<div class="card">' + empty('approved', 'Everything\'s booked', 'Accepted quotes land here until they\'re on the schedule. Mark a pending quote as accepted to see it move.', '<a class="btn" href="#/quotes/pending">Pending Quotes</a><a class="btn btn--primary" href="#/schedule">Open the schedule</a>') + '</div>';
    h += '<div class="cards">' + list.map(function (q) {
      var c = cust(q.customerId), open = UI.picker === q.id;
      return '<div class="card acard" data-id="' + q.id + '"><div class="acard__top">' + ava(c.name) + '<div><b>' + esc(c.name) + '</b><div class="muted" style="font-size:13px">' + esc(addrOf(c)) + '</div></div><span class="acard__amt">' + money(totalOf(q.items)) + '</span></div>' +
        '<div class="reasons" style="margin:0"><span class="pill pill--ok">' + icon('pin') + esc(c.county) + ' · runs ' + routeShort(c.county) + '</span><span class="pill pill--line">Accepted ' + ago(q.accepted) + '</span>' + flags(c) + '</div>' +
        '<ul>' + q.items.map(function (it) { return '<li>' + (it.qty > 1 ? it.qty + ' × ' : '') + esc(priceOf(it.code).name) + '</li>'; }).join('') + '</ul>' +
        (open ? picker('q:' + q.id, c) : '<div class="btns"><button class="btn btn--primary" type="button" data-act="ap-open" data-id="' + q.id + '">' + icon('calendar') + 'Schedule</button><span class="muted" style="font-size:12.5px">Quote ' + q.id + '</span></div>') + '</div>';
    }).join('') + '</div>';
    return h;
  };
  function picker(key, c) {
    var dates = routeDates(c.county, 6), tr = truckFor(c.county), p = UI.pick[key] || {};
    if (!p.date) p.date = dates[0]; if (!p.win) p.win = '8–10am'; UI.pick[key] = p;
    return '<div class="picker"><div><div class="picker__lbl">ROUTE DAY · ' + esc((c.county || 'any').toUpperCase()) + ' · ' + tr.name.toUpperCase() + ' (' + esc(tr.driver.toUpperCase()) + ')</div><div class="opts">' +
      dates.map(function (d) { var n = jobsOn(d, tr.id).length; return '<button class="opt" type="button" data-act="pick-date" data-k="' + key + '" data-v="' + d + '" aria-pressed="' + (p.date === d) + '">' + fmtDay(d) + '<small>' + plural(n, 'job') + ' booked</small></button>'; }).join('') +
      '</div></div><div><div class="picker__lbl">ARRIVAL WINDOW (2 HOURS)</div><div class="opts">' +
      ['8–10am', '10am–noon', '1–3pm', '3–5pm'].map(function (w) { return '<button class="opt" type="button" data-act="pick-win" data-k="' + key + '" data-v="' + w + '" aria-pressed="' + (p.win === w) + '">' + w + '</button>'; }).join('') +
      '</div></div><div class="btns"><button class="btn btn--primary" type="button" data-act="pick-book" data-k="' + key + '">' + icon('check') + 'Book ' + fmtDay(p.date) + ', ' + p.win + '</button><button class="btn btn--quiet" type="button" data-act="pick-cancel" data-k="' + key + '">Cancel</button></div>' +
      '<p class="muted" style="font-size:12.5px">' + (c.optOut ? 'Opted out of texts: the confirmation goes by email.' : 'A confirmation text goes out when you book.') + '</p></div>';
  }
  function bookJob(c, date, win, service, items, extra) {
    var tr = truckFor(c.county);
    var j = { id: nextId('J', S.jobs, 5100), customerId: c.id, date: date, truck: tr.id, window: win, service: service, items: items, status: 'scheduled', notes: '', gallons: null, compartments: null, baffle: null, filter: null, photos: [], report: null, invoiceId: null, texted: false, timeline: [], isNew: true };
    Object.keys(extra || {}).forEach(function (k) { j[k] = extra[k]; });
    S.jobs.push(j);
    return j;
  }

  /* ================================================================
     4. TODAY'S JOBS
     ================================================================ */
  var STEPS = [['scheduled', 'Scheduled'], ['enroute', 'On the way'], ['onsite', 'On site'], ['done', 'Done']];
  function stepIdx(s) { for (var i = 0; i < STEPS.length; i++) if (STEPS[i][0] === s) return i; return 0; }
  SCREENS['/jobs/today'] = function () {
    var t = today(), js = todaysJobs(), done = js.filter(function (j) { return j.status === 'done'; });
    var gal = done.reduce(function (s, j) { return s + (j.gallons || 0); }, 0), texted = js.filter(function (j) { return j.texted; }).length;
    var rc = countiesOn(new Date().getDay());
    var h = head('Today\'s Jobs', 'Each truck\'s day, stop by stop. Move a job along as the driver reports in, and the customer gets an "on the way" text.', crumb(4),
      '<span class="pill pill--line">' + icon('calendar') + fmtDay(t) + (rc.length ? ' · ' + rc.join(' + ') + ' route' : '') + '</span>');
    h += valueLine('<b>' + plural(js.length, 'stop') + '</b> today, ' + done.length + ' done · <b>' + num(gal) + ' gal</b> pumped so far · ' + texted + ' "on the way" texts sent, which saves about <b>20 "when are you coming?" calls a week</b>', 'truck');
    if (!js.length) return h + '<div class="card">' + empty('truck', 'No jobs today', 'Book approved quotes onto a route day and they\'ll show up here on the day.', '<a class="btn btn--primary" href="#/quotes/approved">Approved Quotes</a>') + '</div>';
    h += '<div class="trucks">' + D.trucks.map(function (tr) {
      var tj = js.filter(function (j) { return j.truck === tr.id; }).sort(function (a, b) { return (a.status === 'done') - (b.status === 'done') || byWin(a, b); });
      var dn = tj.filter(function (j) { return j.status === 'done'; }).length;
      return '<section class="card truck"><div class="truck__head"><span class="ava ava--clay">' + esc(initials(tr.driverFull)) + '</span><div><b>' + tr.name + ' · ' + tr.driver + '</b><small>' + tr.side + '</small></div><span class="sp"></span><span class="truck__count">' + dn + '<small>/' + tj.length + ' done</small></span></div>' +
        (tj.length ? tj.map(jobCard).join('') : '<div class="job muted">No stops for this truck today.</div>') + '</section>';
    }).join('') + '</div>';
    return h;
  };
  function jobCard(j) {
    var c = cust(j.customerId), si = stepIdx(j.status);
    var h = '<div class="job' + (j.status === 'done' ? ' is-done' : '') + '" data-id="' + j.id + '"><div class="job__top"><div><div class="job__win">' + esc(j.window) + '</div><button class="who__link" type="button" data-act="customer" data-id="' + c.id + '"><span class="job__name">' + esc(c.name) + '</span></button><div class="job__addr">' + esc(addrOf(c)) + '</div></div>' +
      (j.status === 'done' ? '<span class="pill pill--ok">' + icon('check') + num(j.gallons || 0) + ' gal</span>' : c.optOut ? '<span class="pill pill--bad" title="Opted out of texts">No texts</span>' : '') + '</div>';
    h += '<div class="job__svc">' + esc(j.service) + (c.tank ? ' · ' + num(c.tank) + ' gal tank' : '') + '</div>';
    h += '<div class="steps" aria-label="Status: ' + STEPS[si][1] + '">' + STEPS.map(function (s, i) { return '<div class="step' + (i < si ? ' is-past' : i === si ? ' is-now' : '') + '"><i></i><span>' + s[1] + '</span></div>'; }).join('') + '</div>';
    if (j.notes) h += '<div class="job__note">' + icon('note') + ' ' + esc(j.notes) + '</div>';
    if (UI.noteOpen === j.id) h += '<div class="inline-note" style="margin-bottom:8px"><input class="inp" id="note-' + j.id + '" placeholder="Note for the driver or the record" value="' + esc(j.notes) + '"><button class="btn btn--sm btn--dark" type="button" data-act="job-note-save" data-id="' + j.id + '">Save</button></div>';
    if (j.status === 'onsite') {
      h += '<div class="donebox"><label class="fld">Gallons pumped<input class="inp" type="number" min="0" step="10" id="gal-' + j.id + '" value="' + (c.tank || 1000) + '"></label>' +
        '<label class="fld">Compartments<select class="sel" id="cmp-' + j.id + '"><option>2</option><option>1</option></select></label>' +
        '<label class="fld">Baffles<select class="sel" id="baf-' + j.id + '"><option>Good</option><option>Outlet baffle worn</option><option>Inlet baffle worn</option><option>Baffle missing</option><option>Inlet baffle replaced</option></select></label></div>';
    }
    h += '<div class="btns">';
    if (j.status === 'scheduled') h += '<button class="btn btn--sm btn--primary" type="button" data-act="job-next" data-id="' + j.id + '">' + icon('truck') + 'On the way</button>';
    if (j.status === 'enroute') h += '<button class="btn btn--sm btn--primary" type="button" data-act="job-next" data-id="' + j.id + '">' + icon('pin') + 'Arrived</button>';
    if (j.status === 'onsite') h += '<button class="btn btn--sm btn--primary" type="button" data-act="job-finish" data-id="' + j.id + '">' + icon('check') + 'Finish job</button>';
    if (j.status !== 'done' && j.status !== 'onsite') h += j.texted ? '<span class="pill pill--ok">' + icon('sms') + 'Texted</span>' : '<button class="btn btn--sm" type="button" data-act="job-text" data-id="' + j.id + '">' + icon('sms') + 'Text "on the way"</button>';
    if (j.status !== 'done') h += '<button class="btn btn--sm btn--quiet" type="button" data-act="job-note" data-id="' + j.id + '">' + icon('note') + 'Note</button>';
    if (j.status === 'done') h += '<a class="btn btn--sm" href="#/jobs/completed?id=' + j.id + '">In Completed Jobs ' + icon('arrow') + '</a>';
    return h + '</div></div>';
  }
  function jById(id) { return S.jobs.filter(function (j) { return j.id === id; })[0]; }
  function onWayMsg(j) { var c = cust(j.customerId), tr = truck(j.truck); return 'Hi ' + first(c.name) + ', it\'s Laurel Fork Septic. ' + tr.driver + ' is on the way in ' + tr.name + ' and should be at ' + c.street + ' in about 25 minutes. Please unlock any gates and keep pets inside. Thanks!'; }

  /* ================================================================
     5. EMERGENCY REQUESTS
     ================================================================ */
  function waitTxt(iso, words) {
    var s = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000)), m = Math.floor(s / 60), hh = Math.floor(m / 60);
    if (words) return hh ? hh + ' h ' + (m % 60) + ' min' : m + ' min';
    return (hh ? hh + ':' + pad(m % 60) : m) + ':' + pad(s % 60);
  }
  function tickTimers() { $$('[data-since]').forEach(function (el) { el.textContent = waitTxt(el.getAttribute('data-since'), el.getAttribute('data-fmt') === 'words'); }); }
  function etaFor(e, tid) { var c = cust(e.customerId); return truck(tid).counties.indexOf(c.county) > -1 ? 40 : 75; }
  SCREENS['/emergencies'] = function () {
    var list = openEm(), resolved = S.emergencies.filter(function (e) { return e.status === 'resolved'; }).sort(function (a, b) { return a.resolvedAt < b.resolvedAt ? 1 : -1; });
    var oc = truck(S.settings.onCall), ah = S.settings.afterHours;
    var h = head('Emergency Requests', 'Backups and alarms, pinned to the top with how long each customer has been waiting. Assign a truck and send an ETA in one go.', crumb(5),
      '<span class="pill pill--line">' + icon('phone') + 'On call: ' + oc.driver + ' · ' + oc.name + '</span>');
    h += valueLine('Average time to first ETA text this month: <b>9 min</b> · 14 after-hours call-outs brought in <b>' + money(14 * 150) + '</b> in trip charges · nobody waits without hearing from us', 'clock');
    h += '<div class="card eswitch' + (ah ? ' is-on' : '') + '"><label class="switch"><input type="checkbox" data-change="afterhours"' + (ah ? ' checked' : '') + '><span class="switch__t"></span>' + icon('moon') + ' After-hours mode</label><p>' +
      (ah ? 'On. Calls forward to ' + oc.driverFull + ' (' + oc.name + '). Customers are told about the <b>$150 after-hours trip charge</b> before a truck is sent, and it\'s added to the ETA text.' : 'Off: office hours, no trip charge. Turn it on after 5pm and on weekends; ETA texts will then mention the $150 after-hours trip charge.') + '</p></div>';
    if (!list.length) h += '<div class="card">' + empty('check', 'No emergencies right now', 'When someone calls or uses the website\'s emergency form, it\'s pinned here with a live waiting timer.') + '</div>';
    list.forEach(function (e) {
      var c = cust(e.customerId), sel = e.truck || UI.pick['e:' + e.id] || (truckFor(c.county).id);
      var mins = (Date.now() - Date.parse(e.at)) / 60000, eta = etaFor(e, sel), tr = truck(sel);
      var msg = etaMsg(e, sel);
      h += '<div class="card ecard" data-id="' + e.id + '"><div><div class="ecard__head"><h2>' + esc(c.name) + '</h2><span class="wait' + (mins > 30 ? ' wait--long' : '') + '">' + icon('clock') + 'Waiting <span data-since="' + e.at + '">' + waitTxt(e.at) + '</span></span>' +
        '<span class="pill pill--line">' + icon((CH[e.channel] || ['phone'])[0]) + esc(chName(e.channel)) + '</span>' + (e.web ? '<span class="pill pill--web">' + icon('web') + 'From the website</span>' : '') + (e.status === 'assigned' ? '<span class="pill pill--ok">' + icon('truck') + tr.name + ' sent · ETA ' + esc(e.eta) + '</span>' : '') + '</div>' +
        '<div class="detail__meta"><span>' + icon('pin') + esc(addrOf(c)) + (c.county ? ' · ' + esc(c.county) : '') + '</span><span>' + icon('phone') + esc(c.phone) + '</span><span>' + icon('clock') + 'Called ' + fmtTime(e.at) + '</span></div>' +
        (c.tank ? '<div class="muted" style="font-size:13px;margin-top:4px">' + num(c.tank) + ' gal tank' + (c.lastPumped ? ' · last pumped ' + mmyyyy(c.lastPumped) : '') + (c.household ? ' · ' + plural(c.household, 'person', 'people') : '') + '</div>' : '') +
        '<div class="symptoms">' + e.symptoms.map(function (s) { return '<span class="symptom">' + esc(s) + '</span>'; }).join('') + '</div>' +
        (e.notes ? '<p class="quoteline" style="margin-bottom:8px">' + esc(e.notes) + '</p>' : '') + (flags(c) ? '<div class="reasons">' + flags(c) + '</div>' : '') +
        (e.timeline && e.timeline.length ? '<ul class="timeline">' + e.timeline.slice().reverse().map(function (x) { return '<li>' + x.text + ' · ' + ago(x.at) + '</li>'; }).join('') + '</ul>' : '') + '</div>' +
        '<div><div class="picker__lbl" style="margin-bottom:6px">ASSIGN TRUCK</div><div class="tbtns">' + D.trucks.map(function (t) {
          return '<button class="tbtn" type="button" data-act="em-truck" data-id="' + e.id + '" data-v="' + t.id + '" aria-pressed="' + (sel === t.id) + '">' + t.name + '<small>' + t.driver + ' · ' + etaFor(e, t.id) + ' min</small></button>';
        }).join('') + '</div><div class="picker__lbl" style="margin:12px 0 6px">ETA TEXT</div><div class="bub bub--out" style="max-width:100%;border-bottom-right-radius:16px">' + esc(msg) + '</div>' +
        '<div class="btns" style="margin-top:12px"><button class="btn btn--primary" type="button" data-act="em-send" data-id="' + e.id + '">' + icon('send') + (e.texted ? 'Resend ETA' : 'Send ETA · ' + tr.name) + '</button><button class="btn" type="button" data-act="em-resolve" data-id="' + e.id + '">' + icon('check') + 'Resolve</button></div>' +
        '<p class="muted" style="font-size:12.5px;margin-top:8px">' + (c.optOut ? 'Opted out of texts: the ETA will be phoned through.' : 'ETA ' + eta + ' min from ' + tr.side + '.') + '</p></div></div>';
    });
    if (resolved.length) h += '<h2 class="sec-title" style="margin-top:22px">Resolved today and earlier</h2><div class="card resolved"><div class="tbl-wrap"><table class="tbl tbl-cards"><thead><tr><th>Customer</th><th>Problem</th><th>Truck</th><th>Resolved</th></tr></thead><tbody>' +
      resolved.map(function (e) { var c = cust(e.customerId); return '<tr data-id="' + e.id + '"><td>' + whoCell(c) + '</td><td data-l="Problem">' + esc(e.symptoms[0]) + '</td><td data-l="Truck">' + (e.truck ? truck(e.truck).name + ' · ' + truck(e.truck).driver : '–') + '</td><td data-l="Resolved">' + (e.resolvedAt ? ago(e.resolvedAt) : '') + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
    return h;
  };
  function etaMsg(e, tid) {
    var c = cust(e.customerId), tr = truck(tid), eta = etaFor(e, tid);
    return 'Hi ' + first(c.name) + ', it\'s Laurel Fork Septic. ' + tr.driver + ' is headed your way in ' + tr.name + ', ETA about ' + eta + ' minutes. Until then, please don\'t run water, flush or do laundry.' + (S.settings.afterHours ? ' After-hours visits have a $150 trip charge on top of the work.' : '');
  }
  function emById(id) { return S.emergencies.filter(function (e) { return e.id === id; })[0]; }

  /* ================================================================
     6. COMPLETED JOBS
     ================================================================ */
  SCREENS['/jobs/completed'] = function () {
    var all = completedWeek(), list = all.filter(function (j) { return UI.compFilter === 'all' || (UI.compFilter === 'report' ? j.report !== 'sent' : !j.invoiceId); });
    var gal = all.reduce(function (s, j) { return s + (j.gallons || 0); }, 0), sent = all.filter(function (j) { return j.report === 'sent'; }).length;
    var uninv = all.filter(function (j) { return !j.invoiceId; }), uninvAmt = uninv.reduce(function (s, j) { return s + totalOf(j.items); }, 0);
    var h = head('Completed Jobs', 'Everything finished in the last 7 days, with what the crew found. Send the customer their report and turn the job into an invoice.', crumb(6));
    h += valueLine('<b>' + plural(all.length, 'job') + '</b> this week · <b>' + num(gal) + ' gallons</b> pumped · reports sent on ' + (all.length ? Math.round(sent / all.length * 100) : 0) + '% · <b>' + money(uninvAmt) + '</b> not invoiced yet', 'drop');
    var nRep = all.filter(function (j) { return j.report !== 'sent'; }).length;
    h += '<div class="toolbar"><div class="chips">' + [['all', 'All', all.length], ['report', 'Report not sent', nRep], ['invoice', 'Not invoiced', uninv.length]].map(function (f) {
      return '<button class="chip" type="button" data-act="comp-filter" data-v="' + f[0] + '" aria-pressed="' + (UI.compFilter === f[0]) + '">' + f[1] + ' <span class="chip__n">' + f[2] + '</span></button>'; }).join('') + '</div></div>';
    if (!list.length) return h + '<div class="card">' + empty('done', all.length ? 'All caught up' : 'Nothing finished yet this week', all.length ? 'Every report in this view is sent and every job is invoiced.' : 'Jobs move here when a driver finishes them in Today\'s Jobs.', all.length ? '<button class="btn" type="button" data-act="comp-filter" data-v="all">Show all</button>' : '<a class="btn btn--primary" href="#/jobs/today">Today\'s Jobs</a>') + '</div>';
    h += '<div class="card"><div class="tbl-wrap"><table class="tbl tbl-cards"><thead><tr><th>Day</th><th>Customer</th><th>Service</th><th class="r">Gallons</th><th>Tank condition</th><th>Photos</th><th>Report</th><th></th></tr></thead><tbody>' +
      list.map(function (j) {
        var c = cust(j.customerId), warn = j.baffle && j.baffle !== 'Good';
        return '<tr data-id="' + j.id + '"><td data-l="Day" class="num">' + fmtDay(j.date) + '<br><small class="muted">' + truck(j.truck).name + ' · ' + truck(j.truck).driver + '</small></td><td>' + whoCell(c, c.town) + '</td>' +
          '<td data-l="Service">' + esc(j.service) + '<br><small class="muted">' + money(totalOf(j.items)) + '</small></td><td class="r num" data-l="Gallons"><b>' + num(j.gallons || 0) + '</b><br><small class="muted">' + plural(j.compartments || 1, 'compartment') + '</small></td>' +
          '<td data-l="Condition"><span class="cond' + (warn ? ' cond--warn' : '') + '">' + esc(j.baffle || '–') + '</span><br><small class="muted">Filter: ' + esc(j.filter || '–') + '</small></td>' +
          '<td data-l="Photos"><div class="thumbs">' + (j.photos.length ? j.photos.map(function (p, k) { return '<button class="thumb" type="button" data-act="photo" data-id="' + j.id + '" data-k="' + k + '" aria-label="Open photo ' + (k + 1) + '"><img src="../assets/img/photos/' + esc(p) + '" alt="" loading="lazy"></button>'; }).join('') : '<span class="muted">None</span>') + '</div></td>' +
          '<td data-l="Report">' + (j.report === 'sent' ? '<span class="pill pill--ok">' + icon('check') + 'Sent</span>' : '<span class="pill pill--soon">Not sent</span>') + '</td>' +
          '<td class="acts"><div class="btns" style="flex-wrap:nowrap">' + (j.report !== 'sent' ? '<button class="btn btn--sm" type="button" data-act="comp-report" data-id="' + j.id + '">' + icon('send') + 'Send report</button>' : '') +
          (j.invoiceId ? '<a class="btn btn--sm btn--quiet" href="#/invoices?id=' + j.invoiceId + '">' + icon('invoice') + esc(j.invoiceId) + '</a>' : '<button class="btn btn--sm btn--primary" type="button" data-act="comp-invoice" data-id="' + j.id + '">' + icon('invoice') + 'Create invoice</button>') + '</div></td></tr>';
      }).join('') + '</tbody></table></div></div>';
    return h;
  };

  /* ================================================================
     7. PENDING INVOICES
     ================================================================ */
  SCREENS['/invoices'] = function () {
    var list = unpaid(), total = list.reduce(function (s, i) { return s + i.amount; }, 0);
    var b = [0, 0, 0, 0, 0], bn = [0, 0, 0, 0, 0]; list.forEach(function (i) { var k = bucketOf(invAge(i)); b[k] += i.amount; bn[k]++; });
    var since = addDays(today(), -30), coll = S.paidRecent.filter(function (p) { return keyOf(p.at) >= since; }).reduce(function (s, p) { return s + p.amount; }, 0);
    var h = head('Pending Invoices', 'Who owes what, oldest first. Send a pay link by text, note promises to pay, and mark invoices paid as checks come in.', crumb(7));
    h += valueLine('<b>' + money(total) + ' outstanding</b> across ' + plural(list.length, 'invoice') + ' · ' + bn[4] + ' over 60 days · one-tap reminders brought in <b>' + money(coll) + '</b> in the last 30 days');
    if (!list.length) return h + '<div class="card">' + empty('invoice', 'All paid up', 'No open invoices. New ones appear here when you create them from Completed Jobs.', '<a class="btn btn--primary" href="#/jobs/completed">Completed Jobs</a>') + '</div>';
    h += '<div class="card inv-sum"><div class="inv-sum__total"><small>Total outstanding</small><b>' + money(total) + '</b><small>' + plural(list.length, 'invoice') + ' · oldest ' + invAge(list[0]) + ' days</small></div><div class="inv-sum__ageing"><div class="card__head" style="padding:0"><h3>Ageing</h3><span class="sp"></span><small>by days since the invoice went out</small></div>' +
      '<div class="segbar" role="img" aria-label="' + [1, 2, 3, 4].map(function (k) { return BUCKETS[k] + ': ' + money(b[k]); }).join(', ') + '">' +
      [1, 2, 3, 4].map(function (k) { if (!b[k]) return ''; var pc = b[k] / total * 100; return '<button class="seg seg--' + k + '" type="button" style="flex:' + b[k] + ' 1 0" data-tip="' + money(b[k]) + '|' + BUCKETS[k] + ' · ' + plural(bn[k], 'invoice') + ' · ' + Math.round(pc) + '%" aria-label="' + BUCKETS[k] + ': ' + money(b[k]) + '">' + (pc >= 13 ? Math.round(pc) + '%' : '') + '</button>'; }).join('') + '</div>' +
      '<div class="legend">' + [1, 2, 3, 4].map(function (k) { return '<span><i class="seg--' + k + '"></i>' + BUCKETS[k] + ' <b>' + money(b[k]) + '</b> (' + bn[k] + ')</span>'; }).join('') + '</div></div></div>';
    h += '<div class="card"><div class="tbl-wrap"><table class="tbl tbl-cards"><thead><tr><th>Invoice</th><th>Customer</th><th>Issued</th><th>Age</th><th class="r">Amount</th><th>Reminders</th><th></th></tr></thead><tbody>' +
      list.map(function (i) {
        var c = cust(i.customerId), age = invAge(i), bk = bucketOf(age), j = i.jobId ? jById(i.jobId) : null;
        var notes = (i.notes || []).map(function (n) { return '<div class="latenote">' + icon('note') + ' <b>' + fmtShort(keyOf(n.at)) + ':</b> ' + esc(n.text) + '</div>'; }).join('');
        return '<tr data-id="' + i.id + '"><td class="num" data-l="Invoice"><b>' + esc(i.id) + '</b><br><small class="muted">' + esc(i.what || (j ? j.service : 'Pump-out')) + '</small></td><td>' + whoCell(c, c.town) + notes +
          (UI.lateOpen === i.id ? '<div class="inline-note"><input class="inp" id="late-' + i.id + '" placeholder="e.g. Promised to pay Friday"><button class="btn btn--sm btn--dark" type="button" data-act="inv-note-save" data-id="' + i.id + '">Add</button></div>' : '') + '</td>' +
          '<td class="num" data-l="Issued">' + fmtShort(i.issued) + '</td><td data-l="Age"><span class="bucket bucket--' + bk + '">' + age + ' days</span></td><td class="r num" data-l="Amount"><b>' + money(i.amount) + '</b></td>' +
          '<td data-l="Reminders" class="muted" style="font-size:13px">' + (i.reminders.length ? plural(i.reminders.length, 'reminder') + '<br>last ' + ago(i.reminders[i.reminders.length - 1]) : 'None yet') + '</td>' +
          '<td class="acts"><div class="btns" style="flex-wrap:nowrap"><button class="btn btn--sm" type="button" data-act="inv-resend" data-id="' + i.id + '">' + icon('sms') + 'Resend link</button><button class="btn btn--sm btn--primary" type="button" data-act="inv-paid" data-id="' + i.id + '">' + icon('check') + 'Mark paid</button><button class="btn btn--sm btn--quiet" type="button" data-act="inv-note" data-id="' + i.id + '" title="Add late note">' + icon('note') + 'Note</button></div></td></tr>';
      }).join('') + '</tbody></table></div></div>';
    return h;
  };
  function invById(id) { return S.invoices.filter(function (i) { return i.id === id; })[0]; }

  /* ================================================================
     8. UPCOMING MAINTENANCE
     ================================================================ */
  SCREENS['/maintenance'] = function () {
    var t = today(), all = maintList();
    var list = all.filter(function (c) { var over = c.due < t; return UI.maintFilter === 'all' || (UI.maintFilter === 'overdue' ? over : !over); });
    var nOver = all.filter(function (c) { return c.due < t; }).length, nSel = Object.keys(UI.maintSel).filter(function (k) { return UI.maintSel[k] && all.some(function (c) { return c.id === k; }); }).length;
    var h = head('Upcoming Maintenance', 'Tanks coming due in the next 60 days that aren\'t booked yet. One text offers two route days; a reply of 1 or 2 books it.', crumb(8));
    h += valueLine('<b>' + plural(all.length, 'tank') + '</b> due and not booked ≈ <b>' + money(all.length * 395) + '</b> of pump-outs · reminder texts booked <b>31 pump-outs last quarter</b> without a phone call', 'remind');
    h += '<div class="toolbar"><div class="chips">' + [['all', 'All', all.length], ['overdue', 'Overdue', nOver], ['soon', 'Due soon', all.length - nOver]].map(function (f) {
      return '<button class="chip" type="button" data-act="maint-filter" data-v="' + f[0] + '" aria-pressed="' + (UI.maintFilter === f[0]) + '">' + f[1] + ' <span class="chip__n">' + f[2] + '</span></button>'; }).join('') +
      '</div><span class="sp"></span><span class="muted" style="font-size:13px">Reminders go ' + S.settings.leadDays + ' days ahead · change in Settings</span><button class="btn btn--primary" type="button" data-act="maint-bulk"' + (nSel ? '' : ' disabled') + '>' + icon('send') + 'Remind selected' + (nSel ? ' (' + nSel + ')' : '') + '</button></div>';
    if (!list.length) return h + '<div class="card">' + empty('maint', all.length ? 'Nothing in this view' : 'Nobody due in the next 60 days', all.length ? 'Try another filter.' : 'Every tank coming due is booked or reminded. Nice work.', all.length ? '<button class="btn" type="button" data-act="maint-filter" data-v="all">Show all</button>' : '') + '</div>';
    var allSel = list.every(function (c) { return UI.maintSel[c.id]; });
    h += '<div class="card"><div class="tbl-wrap"><table class="tbl tbl-cards"><thead><tr><th style="width:36px"><input class="chk" type="checkbox" data-change="maint-all" aria-label="Select all"' + (allSel ? ' checked' : '') + '></th><th>Customer</th><th>Tank</th><th>Last pump-out</th><th>Due</th><th>Status</th><th>Reminder</th><th></th></tr></thead><tbody>' +
      list.map(function (c) {
        var d = diff(t, c.due), over = d < 0;
        return '<tr data-id="' + c.id + '"><td class="chk-cell"><input class="chk" type="checkbox" data-change="maint-sel" data-id="' + c.id + '" aria-label="Select ' + esc(c.name) + '"' + (UI.maintSel[c.id] ? ' checked' : '') + '></td><td>' + whoCell(c) + (c.optOut ? '<div style="margin-top:4px">' + flags(c) + '</div>' : '') + '</td>' +
          '<td data-l="Tank" class="num">' + num(c.tank) + ' gal<br><small class="muted">' + plural(c.household, 'person', 'people') + ' · every ' + c.interval + ' yrs</small></td>' +
          '<td data-l="Last pump-out" class="num">' + mmyyyy(c.lastPumped) + '</td><td data-l="Due" class="num">' + fmtShort(c.due) + '<br><small class="muted">' + (over ? -d + ' days ago' : 'in ' + d + ' days') + '</small></td>' +
          '<td data-l="Status">' + (over ? '<span class="pill pill--overdue">Overdue</span>' : '<span class="pill pill--soon">Due soon</span>') + '</td>' +
          '<td data-l="Reminder" style="font-size:13px">' + (openQuote(c.id) ? '<a class="pill pill--line" href="#/quotes/pending?id=' + openQuote(c.id).id + '" style="text-decoration:none;margin-bottom:4px">' + icon('quote') + 'Quote ' + openQuote(c.id).id + ' out</a><br>' : '') + (c.reminded ? '<span class="pill pill--ok">' + icon('check') + 'Sent ' + ago(c.reminded.at) + '</span><br><small class="muted">by ' + esc(c.reminded.by) + '</small>' : '<span class="muted">Not yet</span>') + '</td>' +
          '<td class="acts"><div class="btns" style="flex-wrap:nowrap"><button class="btn btn--sm" type="button" data-act="maint-remind" data-id="' + c.id + '">' + icon('sms') + (c.reminded ? 'Remind again' : 'Send reminder') + '</button><button class="btn btn--sm btn--primary" type="button" data-act="maint-book" data-id="' + c.id + '">' + icon('calendar') + 'Book</button></div></td></tr>';
      }).join('') + '</tbody></table></div></div>';
    return h;
  };
  function openQuote(cid) { return S.quotes.filter(function (q) { return q.customerId === cid && q.status === 'pending'; })[0]; }
  function reminderMsg(c) {
    var d = routeDates(c.county, 2);
    return 'Hi ' + first(c.name) + ', the ' + num(c.tank) + ' gal tank at ' + c.street + ' was last pumped ' + mmyyyy(c.lastPumped) + ', so it\'s ' + (c.due < today() ? 'overdue' : 'coming due') + ' for a pump-out. We\'re in ' + c.town + ' on ' + fmtDay(d[0]) + ' and ' + fmtDay(d[1]) + '. Reply 1 for ' + DOW[pk(d[0]).getDay()] + ', 2 for ' + DOW[pk(d[1]).getDay()] + ', or call ' + S.settings.business.phone + '. Laurel Fork Septic';
  }

  /* ================================================================
     SCHEDULE
     ================================================================ */
  SCREENS['/schedule'] = function () {
    var mon = weekStart(UI.week), t = today(), days = [0, 1, 2, 3, 4, 5].map(function (i) { return addDays(mon, i); });
    var wj = S.jobs.filter(function (j) { return j.date >= days[0] && j.date <= days[5]; });
    var h = head('Schedule', 'The week by truck. Each day shows which counties are on the route, so new bookings go where the trucks already are.', 'Office',
      '<button class="btn" type="button" data-act="week" data-v="-1" aria-label="Previous week">' + icon('left') + '</button><button class="btn" type="button" data-act="week" data-v="0">This week</button><button class="btn" type="button" data-act="week" data-v="1" aria-label="Next week">' + icon('right') + '</button>');
    h += valueLine('<b>' + plural(wj.length, 'job') + '</b> the week of ' + fmtShort(mon) + ' · ' + wj.filter(function (j) { return j.status === 'done'; }).length + ' done · trucks stay in their own counties on route days, about <b>40 fewer miles</b> a week', 'route');
    h += '<div class="card board__wrap"><div class="board"><div class="board__corner">Week of ' + fmtShort(mon) + '</div>' + days.map(function (d) {
      var cs = countiesOn(pk(d).getDay());
      return '<div class="board__day' + (d === t ? ' is-today' : '') + '"><b>' + fmtDay(d) + (d === t ? ' · today' : '') + '</b><small>' + (cs.length ? cs.map(function (c) { return '<span class="cty">' + c + '</span>'; }).join('') : '<span class="muted" style="font-size:11px">No county route</span>') + '</small></div>';
    }).join('');
    D.trucks.forEach(function (tr) {
      h += '<div class="board__truck"><b>' + tr.name + '</b><small>' + tr.driver + ' · ' + tr.side + '</small></div>' + days.map(function (d) {
        var js = S.jobs.filter(function (j) { return j.date === d && j.truck === tr.id; }).sort(byWin);
        return '<div class="board__cell' + (d === t ? ' is-today' : '') + '">' + js.map(function (j) { var c = cust(j.customerId); return '<button class="bjob' + (j.status === 'done' ? ' is-done' : '') + (j.isNew ? ' is-new' : '') + '" type="button" data-act="sched-job" data-id="' + j.id + '"><b>' + esc(c.name) + '</b><span>' + esc(j.window) + ' · ' + esc(c.town) + '</span></button>'; }).join('') + '</div>';
      }).join('');
    });
    h += '</div></div><p class="muted" style="font-size:12.5px;margin-top:10px">Green edge: booked · clay edge: booked in this session · faded: done. Click a job to move it or text the customer.</p>';
    return h;
  };
  function jobModal(j) {
    var c = cust(j.customerId), next = routeDates(c.county, 3).filter(function (d) { return d > j.date; })[0];
    openModal(modalHead(esc(c.name), esc(j.service) + ' · ' + fmtDay(j.date) + ', ' + esc(j.window) + ' · ' + truck(j.truck).name + ' (' + truck(j.truck).driver + ')') +
      '<div class="modal__body"><dl class="facts" style="margin-top:0"><div><dt>Address</dt><dd>' + esc(addrOf(c)) + '</dd></div><div><dt>County</dt><dd>' + esc(c.county) + ' · ' + routeShort(c.county) + '</dd></div><div><dt>Status</dt><dd>' + STEPS[stepIdx(j.status)][1] + '</dd></div><div><dt>Price</dt><dd>' + money(totalOf(j.items)) + '</dd></div></dl>' +
      (j.notes ? '<p class="quoteline">' + esc(j.notes) + '</p>' : '') + '</div>' +
      '<div class="modal__foot"><button class="btn" type="button" data-act="customer" data-id="' + c.id + '">' + icon('user') + 'Customer</button>' + (j.date === today() ? '<a class="btn" href="#/jobs/today?id=' + j.id + '" data-act="modal-close">Open in Today\'s Jobs</a>' : '') +
      (j.status !== 'done' && next ? '<button class="btn btn--primary" type="button" data-act="sched-move" data-id="' + j.id + '" data-v="' + next + '">' + icon('arrow') + 'Move to ' + fmtDay(next) + '</button>' : '') + '</div>', 'is-narrow');
  }

  /* ================================================================
     SETTINGS
     ================================================================ */
  SCREENS['/settings'] = function () {
    var b = S.settings.business, rd = S.settings.routeDays;
    var h = head('Settings', 'Business details, the county route days that drive scheduling and reminders, and the demo reset.', 'Office');
    h += '<div class="settings"><div class="card"><div class="card__head"><h2>Business details</h2></div><div class="card__body"><form class="form-grid" data-form="biz">' +
      '<label class="fld full">Business name<input class="inp" name="name" value="' + esc(b.name) + '"></label><label class="fld">Phone<input class="inp" name="phone" value="' + esc(b.phone) + '"></label>' +
      '<label class="fld">Email<input class="inp" name="email" value="' + esc(b.email) + '"></label><label class="fld full">Address<input class="inp" name="address" value="' + esc(b.address) + '"></label>' +
      '<label class="fld full">Hours<input class="inp" name="hours" value="' + esc(b.hours) + '"></label><div class="full btns"><button class="btn btn--primary" type="button" data-act="biz-save">Save details</button></div></form></div></div>';
    h += '<div class="card"><div class="card__head"><h2>Route days</h2><span class="sp"></span><small>scheduling only offers these days</small></div><div class="card__body"><table class="rd"><thead><tr><th>County</th>' + [1, 2, 3, 4, 5, 6].map(function (d) { return '<th>' + DOW[d] + '</th>'; }).join('') + '</tr></thead><tbody>' +
      Object.keys(rd).map(function (c) { return '<tr><td>' + c + '<br><small class="muted" style="font-weight:400">' + truckFor(c).name + '</small></td>' + [1, 2, 3, 4, 5, 6].map(function (d) { return '<td><input class="chk" type="checkbox" data-change="route-day" data-c="' + c + '" data-d="' + d + '" aria-label="' + c + ' on ' + DOW[d] + '"' + (rd[c].indexOf(d) > -1 ? ' checked' : '') + '></td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div></div>';
    h += '<div class="card"><div class="card__head"><h2>Reminders and on-call</h2></div><div class="card__body"><div class="form-grid">' +
      '<label class="fld">Send pump-out reminders<select class="sel" data-change="lead-days">' + [14, 21, 30, 45, 60].map(function (n) { return '<option value="' + n + '"' + (S.settings.leadDays === n ? ' selected' : '') + '>' + n + ' days before due</option>'; }).join('') + '</select></label>' +
      '<label class="fld">Send by<select class="sel" data-change="remind-by"><option value="text"' + (S.settings.remindBy === 'text' ? ' selected' : '') + '>Text, email if opted out</option><option value="both"' + (S.settings.remindBy === 'both' ? ' selected' : '') + '>Text and email</option><option value="email"' + (S.settings.remindBy === 'email' ? ' selected' : '') + '>Email only</option></select></label>' +
      '<label class="fld">On call this week<select class="sel" data-change="on-call">' + D.trucks.map(function (t) { return '<option value="' + t.id + '"' + (S.settings.onCall === t.id ? ' selected' : '') + '>' + t.driverFull + ' · ' + t.name + '</option>'; }).join('') + '</select></label>' +
      '<div class="fld">After-hours mode<label class="switch" style="height:36px"><input type="checkbox" data-change="afterhours"' + (S.settings.afterHours ? ' checked' : '') + '><span class="switch__t"></span>' + (S.settings.afterHours ? 'On' : 'Off') + '</label></div></div></div></div>';
    h += '<div class="card"><div class="card__head"><h2>Demo data</h2></div><div class="card__body"><p class="muted" style="margin-bottom:12px">Everything you change in this prototype is saved in this browser. Reset puts the demo back to how it started. Leads you sent from the website in this browser stay and come back into New Inquiries.</p><button class="btn btn--danger" type="button" data-act="reset-ask">' + icon('reset') + 'Reset demo data</button></div></div></div>';
    return h;
  };

  /* ================================================================
     customer profile, photos
     ================================================================ */
  function customerModal(id) {
    var c = cust(id), t = today();
    var jobs = S.jobs.filter(function (j) { return j.customerId === id; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var qs = S.quotes.filter(function (q) { return q.customerId === id; }), inv = S.invoices.filter(function (i) { return i.customerId === id; });
    var hist = [];
    jobs.forEach(function (j) { hist.push([j.date, icon('truck') + '<span>' + esc(j.service) + (j.gallons ? ' · ' + num(j.gallons) + ' gal' : '') + '</span>', '<span class="muted">' + (j.date > t ? 'booked ' : '') + fmtShort(j.date) + '</span>']); });
    qs.forEach(function (q) { hist.push([keyOf(q.created), icon('quote') + '<span>Quote ' + q.id + ' · ' + money(totalOf(q.items)) + ' · ' + q.status + '</span>', '<span class="muted">' + fmtShort(keyOf(q.created)) + '</span>']); });
    inv.forEach(function (i) { hist.push([i.issued, icon('invoice') + '<span>' + i.id + ' · ' + money(i.amount) + ' · ' + i.status + '</span>', '<span class="muted">' + fmtShort(i.issued) + '</span>']); });
    if (c.lastPumped) hist.push([c.lastPumped, icon('drop') + '<span>Pump-out (from history)</span>', '<span class="muted">' + mmyyyy(c.lastPumped) + '</span>']);
    hist.sort(function (a, b) { return a[0] < b[0] ? 1 : -1; });
    openModal(modalHead(esc(c.name), esc(addrOf(c)) + (c.county ? ' · ' + esc(c.county) + ' County' : '')) + '<div class="modal__body">' + (flags(c) ? '<div class="reasons" style="margin:0 0 12px">' + flags(c) + '</div>' : '') +
      (c.contact ? '<p class="muted" style="margin-bottom:10px">' + esc(c.contact) + '</p>' : '') + '<div class="profile"><dl class="facts" style="margin:0;grid-template-columns:1fr 1fr"><div><dt>Phone</dt><dd>' + esc(c.phone || '–') + '</dd></div><div><dt>Email</dt><dd style="word-break:break-all">' + esc(c.email || '–') + '</dd></div>' +
      '<div><dt>Tank</dt><dd>' + (c.tank ? num(c.tank) + ' gal' : '–') + '</dd></div><div><dt>Household</dt><dd>' + (c.household ? plural(c.household, 'person', 'people') : c.commercial ? 'Restaurant' : '–') + '</dd></div>' +
      '<div><dt>Last pump-out</dt><dd>' + (c.lastPumped ? mmyyyy(c.lastPumped) : '–') + '</dd></div><div><dt>Next due</dt><dd>' + (c.due ? fmtShort(c.due) + ' ' + pk(c.due).getFullYear() : c.commercial ? 'Route, every 4 weeks' : '–') + '</dd></div></dl>' +
      '<div><h3 class="sec-title">History</h3><ul class="hist">' + (hist.length ? hist.slice(0, 8).map(function (x) { return '<li>' + x[1] + x[2] + '</li>'; }).join('') : '<li><span class="muted">No history yet</span></li>') + '</ul></div></div></div>' +
      '<div class="modal__foot"><button class="btn" type="button" data-act="cust-call" data-id="' + c.id + '">' + icon('phone') + 'Call</button><button class="btn btn--primary" type="button" data-act="cust-text" data-id="' + c.id + '">' + icon('sms') + 'Text</button></div>', 'is-wide');
  }
  function photoModal(j, k) {
    var c = cust(j.customerId), p = j.photos[k];
    openModal(modalHead(esc(c.name) + ' · photo ' + (k + 1) + ' of ' + j.photos.length, esc(j.service) + ' · ' + fmtDay(j.date) + ' · ' + truck(j.truck).driver) +
      '<div class="modal__body lightbox"><img src="../assets/img/photos/' + esc(p) + '" alt="Job photo: ' + esc(j.service) + ' at ' + esc(c.street) + '"></div>' +
      '<div class="modal__foot"><span class="sp">Photos attach to the job record and the customer report.</span>' + (j.photos.length > 1 ? '<button class="btn" type="button" data-act="photo" data-id="' + j.id + '" data-k="' + ((k - 1 + j.photos.length) % j.photos.length) + '">' + icon('left') + 'Prev</button><button class="btn" type="button" data-act="photo" data-id="' + j.id + '" data-k="' + ((k + 1) % j.photos.length) + '">Next' + icon('right') + '</button>' : '') + '</div>');
  }

  /* ================================================================
     ACTIONS
     ================================================================ */
  var A = {};
  A['drawer-open'] = function () { $('#side').classList.add('is-open'); $('#scrim').hidden = false; };
  A['drawer-close'] = function () { $('#side').classList.remove('is-open'); $('#scrim').hidden = true; };
  A['modal-close'] = closeModal;
  A['modal-send'] = function () { var f = Modal.onSend; closeModal(); if (f) f(); };
  A['chart-table'] = function () { UI.chartTable = !UI.chartTable; render(false); };
  A['signout'] = function () { location.href = 'login.html'; };
  A['customer'] = function (el) { customerModal(el.dataset.id); };
  A['cust-call'] = function (el) { var c = cust(el.dataset.id); closeModal(); toast('Calling ' + esc(c.name) + ' · ' + esc(c.phone) + ' (demo: no call is placed)'); };
  A['cust-text'] = function (el) {
    var c = cust(el.dataset.id);
    sendModal({ title: 'Text ' + esc(first(c.name)), c: c, editable: true, text: 'Hi ' + first(c.name) + ', it\'s Karen at Laurel Fork Septic. ', onSend: function (txt, ch) { logAct('note', 'Texted ' + c.name, ''); save(); toast('Text sent to ' + esc(c.name)); render(false); } });
  };

  // inquiries
  A['inq-tier'] = function (el) { UI.tier = el.dataset.v; if (el.dataset.v === 'all') UI.channel = 'all'; UI.inqPicked = false; render(false); };
  A['inq-pick'] = function (el) { UI.inq = el.dataset.id; UI.inqPicked = true; render(false); if (window.innerWidth <= 860) window.scrollTo(0, 0); };
  A['inq-back'] = function () { UI.inqPicked = false; render(false); };
  A['inq-call'] = function (el) { var i = inqById(el.dataset.id); tl(i, '<b>Called</b> ' + esc(i.phone)); logAct('lead', 'Called ' + i.name, '#/inquiries?id=' + i.id); commit(); toast('Calling ' + esc(i.name) + ' · ' + esc(i.phone) + ' (demo: no call is placed). Logged on the timeline.'); };
  A['inq-text'] = function (el) {
    var i = inqById(el.dataset.id), c = cust(i.customerId);
    var txt = i.area.status === 'out' ? 'Hi ' + first(i.name) + ', thanks for reaching out to Laurel Fork Septic. ' + (c.town || 'Your area') + ' is outside the counties we serve, but we can recommend a good pumper near you. Want their number?'
      : i.need === 'Inspection for a home sale' ? 'Hi ' + first(i.name) + ', Karen at Laurel Fork Septic. We can do the inspection at ' + c.street + ' on ' + fmtDay(routeDates(c.county, 1)[0]) + ' and have the letter to the lender same day. Does that work?'
      : 'Hi ' + first(i.name) + ', Karen at Laurel Fork Septic here. Thanks for getting in touch. ' + (c.county ? 'We\'re in ' + (c.town || 'your area') + ' on ' + fmtDay(routeDates(c.county, 1)[0]) + '. ' : '') + 'Want me to send a price and hold a spot?';
    sendModal({ title: 'Text ' + esc(first(i.name)), c: { name: i.name, phone: i.phone || c.phone, email: i.email, optOut: c.optOut, bounced: c.bounced }, editable: true, text: txt, sendLabel: 'Send text',
      onSend: function (t) { tl(i, '<b>Texted:</b> “' + esc(t.slice(0, 60)) + (t.length > 60 ? '…' : '') + '”'); logAct('lead', 'Texted ' + i.name, '#/inquiries?id=' + i.id); commit(); toast('Text sent to ' + esc(i.name) + '. Replies will show on the timeline.'); } });
  };
  A['inq-quote'] = function (el) { var q = draftQuote(inqById(el.dataset.id)); UI.quote = q.id; save(); toast('Quote <b>' + q.id + '</b> drafted from the price list. Check it, then send.'); go('#/quotes/pending?id=' + q.id); };
  A['inq-lost'] = function (el) { var i = inqById(el.dataset.id), prev = i.status; i.status = 'lost'; tl(i, '<b>Marked lost</b>'); logAct('lead', i.name + ' marked lost', ''); commit(); toast(esc(i.name) + ' marked lost.', { undo: function () { i.status = prev; i.timeline.pop(); commit(); } }); };
  A['inq-reopen'] = function (el) { var i = inqById(el.dataset.id); i.status = 'new'; tl(i, '<b>Reopened</b>'); commit(); toast('Back in the inbox.'); };
  A['inq-refer'] = function (el) { var i = inqById(el.dataset.id); i.status = 'referred'; tl(i, '<b>Referral sent</b> to a Transylvania County pumper'); logAct('lead', 'Referred ' + i.name + ' to another company (out of area)', ''); commit(); toast('Referral sent to ' + esc(i.name) + ' by ' + esc(i.pref || 'text') + '. Marked as referred out.'); };
  A['inq-merge'] = function (el) {
    var i = inqById(el.dataset.id), t = dupTarget(i);
    if (t) { t.status = 'merged'; t.mergedInto = i.name + ' (' + chName(i.channel) + ', ' + ago(i.at) + ')'; tl(i, '<b>Merged</b> with the ' + esc(chName(t.channel)) + ' from ' + ago(t.at)); }
    else tl(i, '<b>Merged</b> with the earlier ' + esc(chName(i.duplicateOf.channel)));
    i.duplicateOf = null; logAct('lead', 'Merged duplicate requests from ' + i.name, '#/inquiries?id=' + i.id); commit(); toast('Merged into one request. Nobody calls ' + esc(first(i.name)) + ' twice.');
  };
  // quotes
  A['quote-pick'] = function (el) { UI.quote = el.dataset.id; render(false); if (window.innerWidth <= 1100) { var b = $('.builder'); if (b) b.scrollIntoView({ block: 'start', behavior: 'smooth' }); } };
  function curQ() { return qById(UI.quote); }
  A['q-inc'] = function (el) { var q = curQ(); q.items[+el.dataset.i].qty++; commit(); };
  A['q-dec'] = function (el) { var q = curQ(), it = q.items[+el.dataset.i]; if (it.qty > 1) it.qty--; else q.items.splice(+el.dataset.i, 1); commit(); };
  A['q-rm'] = function (el) { var q = curQ(), it = q.items.splice(+el.dataset.i, 1)[0]; commit(); toast('Removed ' + esc(priceOf(it.code).name) + '.', { undo: function () { q.items.splice(+el.dataset.i, 0, it); commit(); } }); };
  A['q-add'] = function () { var q = curQ(), code = $('#addItem').value; if (q.items.some(function (x) { return x.code === code; })) return toast('That line is already on the quote.', { warn: true }); q.items.push({ code: code, qty: 1 }); commit(); toast('Added ' + esc(priceOf(code).name) + ' · ' + money(priceOf(code).price)); };
  A['q-send'] = function (el) {
    var q = qById(el.dataset.id), c = cust(q.customerId);
    if (!q.items.length) return toast('Add at least one line first.', { warn: true });
    sendModal({ title: (q.sent.length ? 'Resend' : 'Send') + ' quote ' + q.id, c: c, editable: false, text: quoteMsg(q), email: quoteEmail(q),
      onSend: function (t, ch) { q.sent.push({ at: nowISO(), by: ch }); logAct('quote', 'Quote ' + q.id + ' ' + (q.sent.length > 1 ? 're' : '') + 'sent to ' + c.name + ' by ' + ch, '#/quotes/pending?id=' + q.id); commit(); toast('Quote ' + q.id + ' sent to ' + esc(c.name) + ' by ' + ch + '.'); } });
  };
  A['q-accept'] = function (el) {
    var q = qById(el.dataset.id), c = cust(q.customerId); q.status = 'approved'; q.accepted = nowISO();
    notify('quote', 'Quote accepted: ' + c.name + ', ' + c.town + ' · ' + money(totalOf(q.items)), '#/quotes/approved');
    logAct('quote', c.name + ' accepted quote ' + q.id + ' (' + money(totalOf(q.items)) + ')', '#/quotes/approved'); UI.quote = null; commit();
    toast(esc(c.name) + ' accepted. Moved to Approved Quotes.', { link: ['#/quotes/approved', 'Schedule it'] });
  };
  A['q-lost'] = function (el) { var q = qById(el.dataset.id), c = cust(q.customerId); q.status = 'lost'; logAct('quote', 'Quote ' + q.id + ' (' + c.name + ') marked lost', ''); UI.quote = null; commit(); toast('Quote ' + q.id + ' marked lost.', { undo: function () { q.status = 'pending'; commit(); } }); };
  // approved / picker
  A['ap-open'] = function (el) { UI.picker = el.dataset.id; render(false); };
  A['pick-date'] = function (el) { UI.pick[el.dataset.k].date = el.dataset.v; pickerRefresh(el.dataset.k); };
  A['pick-win'] = function (el) { UI.pick[el.dataset.k].win = el.dataset.v; pickerRefresh(el.dataset.k); };
  A['pick-cancel'] = function (el) { if (el.dataset.k.indexOf('m:') === 0) closeModal(); else { UI.picker = null; render(false); } };
  function pickerRefresh(k) { if (k.indexOf('m:') === 0) { var c = cust(k.slice(2)); $('#pickerBox').innerHTML = picker(k, c); } else render(false); }
  A['pick-book'] = function (el) {
    var k = el.dataset.k, p = UI.pick[k], j, c, msg;
    if (k.indexOf('q:') === 0) {
      var q = qById(k.slice(2)); c = cust(q.customerId);
      j = bookJob(c, p.date, p.win, q.items.some(function (x) { return x.code === 'inspect'; }) ? 'Real-estate inspection' : q.items.some(function (x) { return x.code === 'riser'; }) ? 'Riser install + pump-out' : q.items.some(function (x) { return x.code === 'pump'; }) ? 'Pump-out' : priceOf(q.items[0].code).name, q.items);
      q.status = 'scheduled'; q.jobId = j.id; UI.picker = null;
    } else {
      c = cust(k.slice(2)); closeModal();
      var items = [{ code: 'pump', qty: 1 }]; if (c.tank > 1000) items.push({ code: 'extra500', qty: Math.ceil((c.tank - 1000) / 500) });
      j = bookJob(c, p.date, p.win, 'Pump-out', items);
    }
    delete UI.pick[k];
    logAct('job', 'Booked ' + c.name + ' for ' + fmtDay(p.date) + ', ' + p.win + ' on ' + truck(j.truck).name, '#/schedule?id=' + j.id);
    commit();
    msg = 'Booked ' + esc(c.name) + ' for <b>' + fmtDay(p.date) + ', ' + p.win + '</b> on ' + truck(j.truck).name + '. ' + (c.optOut ? 'Confirmation emailed.' : 'Confirmation text sent.');
    toast(msg, { link: ['#/schedule?id=' + j.id, 'View on schedule'] });
  };
  // today's jobs
  A['job-next'] = function (el) {
    var j = jById(el.dataset.id), c = cust(j.customerId), i = stepIdx(j.status);
    j.status = STEPS[i + 1][0];
    var extra = '';
    if (j.status === 'enroute' && !j.texted && !c.optOut) { j.texted = true; extra = ' "On the way" text sent to ' + esc(first(c.name)) + '.'; }
    else if (j.status === 'enroute' && c.optOut) extra = ' ' + esc(first(c.name)) + ' opted out of texts: no text sent.';
    logAct('job', truck(j.truck).name + ': ' + c.name + ' · ' + STEPS[i + 1][1].toLowerCase(), '#/jobs/today?id=' + j.id);
    commit(); toast(esc(c.name) + ': <b>' + STEPS[i + 1][1] + '</b>.' + extra);
  };
  A['job-text'] = function (el) {
    var j = jById(el.dataset.id), c = cust(j.customerId);
    if (c.optOut) return toast(esc(c.name) + ' opted out of texts. Call ' + esc(c.phone) + ' instead.', { warn: true });
    sendModal({ title: 'Text "on the way"', c: c, editable: true, text: onWayMsg(j), sendLabel: 'Send text', onSend: function () { j.texted = true; if (j.status === 'scheduled') j.status = 'enroute'; logAct('job', '"On the way" text sent to ' + c.name, '#/jobs/today?id=' + j.id); commit(); toast('"On the way" text sent to ' + esc(c.name) + '.'); } });
  };
  A['job-note'] = function (el) { UI.noteOpen = UI.noteOpen === el.dataset.id ? null : el.dataset.id; render(false); var f = $('#note-' + el.dataset.id); if (f) f.focus(); };
  A['job-note-save'] = function (el) { var j = jById(el.dataset.id); j.notes = $('#note-' + j.id).value.trim(); UI.noteOpen = null; commit(); toast('Note saved to the job.'); };
  A['job-finish'] = function (el) {
    var j = jById(el.dataset.id), c = cust(j.customerId);
    j.gallons = Math.max(0, parseInt($('#gal-' + j.id).value, 10) || 0); j.compartments = +$('#cmp-' + j.id).value; j.baffle = $('#baf-' + j.id).value; j.filter = 'Cleaned';
    j.status = 'done'; j.report = 'not sent'; j.photos = j.photos.length ? j.photos : [['pump-out.jpg', 'lids-lawn.jpg'], ['tank-outlet.jpg', 'truck-hoses.jpg'], ['risers.jpg', 'pump-out.jpg']][hashStr(j.id) % 3];
    if (c.interval && !c.commercial) { c.lastPumped = j.date; c.due = addDays(j.date, Math.round(c.interval * 365.25)); }
    logAct('job', truck(j.truck).name + ' finished ' + c.name + ' · ' + num(j.gallons) + ' gal', '#/jobs/completed?id=' + j.id);
    commit(); toast('Done: <b>' + num(j.gallons) + ' gal</b> logged for ' + esc(c.name) + '. Moved to Completed Jobs.', { link: ['#/jobs/completed?id=' + j.id, 'Open'] });
  };
  // emergencies
  A['afterhours'] = function (el) { S.settings.afterHours = el.checked; logAct('emergency', 'After-hours mode ' + (el.checked ? 'on' : 'off'), '#/emergencies'); commit(); toast(el.checked ? 'After-hours mode on. ETA texts now mention the $150 trip charge.' : 'After-hours mode off. Office hours pricing.'); };
  A['em-truck'] = function (el) { var e = emById(el.dataset.id); UI.pick['e:' + e.id] = el.dataset.v; if (e.status === 'assigned') e.truck = el.dataset.v; render(false); toast(truck(el.dataset.v).name + ' (' + truck(el.dataset.v).driver + ') picked. ETA text updated.'); };
  A['em-send'] = function (el) {
    var e = emById(el.dataset.id), c = cust(e.customerId), tid = UI.pick['e:' + e.id] || e.truck || truckFor(c.county).id;
    e.truck = tid; e.status = 'assigned'; e.eta = etaFor(e, tid) + ' min'; e.texted = true;
    tl(e, '<b>' + truck(tid).name + ' assigned</b>, ETA ' + e.eta + (c.optOut ? ' (phoned: opted out of texts)' : ' · text sent'));
    logAct('emergency', truck(tid).name + ' sent to ' + c.name + ', ETA ' + e.eta, '#/emergencies');
    commit(); toast((c.optOut ? 'Call ' + esc(c.name) + ' with the ETA (opted out of texts). ' : 'ETA text sent to ' + esc(c.name) + '. ') + truck(tid).driver + ' is on the way.');
  };
  A['em-resolve'] = function (el) {
    var e = emById(el.dataset.id), c = cust(e.customerId); e.status = 'resolved'; e.resolvedAt = nowISO(); if (!e.truck) e.truck = UI.pick['e:' + e.id] || truckFor(c.county).id;
    logAct('emergency', c.name + '\'s emergency resolved', '#/emergencies'); commit();
    toast(esc(c.name) + '\'s emergency resolved.', { undo: function () { e.status = e.texted ? 'assigned' : 'waiting'; delete e.resolvedAt; commit(); } });
  };
  // completed
  A['comp-filter'] = function (el) { UI.compFilter = el.dataset.v; render(false); };
  A['photo'] = function (el) { photoModal(jById(el.dataset.id), +el.dataset.k); };
  A['comp-report'] = function (el) {
    var j = jById(el.dataset.id), c = cust(j.customerId); j.report = 'sent';
    logAct('job', 'Service report sent to ' + c.name, '#/jobs/completed?id=' + j.id); commit();
    if (c.bounced) toast('Email to ' + esc(c.email) + ' bounced last time, so the report went as a text link.', { warn: true });
    else toast('Report sent to ' + esc(c.name) + (c.optOut ? ' by email' : ' by email and text') + ': ' + num(j.gallons) + ' gal, ' + esc(j.baffle).toLowerCase() + ', ' + plural(j.photos.length, 'photo') + '.');
  };
  A['comp-invoice'] = function (el) {
    var j = jById(el.dataset.id), c = cust(j.customerId);
    var inv = { id: nextId('INV-', S.invoices, 7100), customerId: c.id, issued: today(), amount: totalOf(j.items), status: 'unpaid', jobId: j.id, reminders: [], notes: [] };
    S.invoices.push(inv); j.invoiceId = inv.id;
    logAct('invoice', 'Invoice ' + inv.id + ' created for ' + c.name + ' · ' + money(inv.amount), '#/invoices?id=' + inv.id); commit();
    toast('Invoice <b>' + inv.id + '</b> for ' + money(inv.amount) + ' created and sent to ' + esc(c.name) + '.', { link: ['#/invoices?id=' + inv.id, 'Pending Invoices'] });
  };
  // invoices
  A['inv-resend'] = function (el) {
    var i = invById(el.dataset.id), c = cust(i.customerId), j = i.jobId ? jById(i.jobId) : null;
    var txt = 'Hi ' + first(c.name) + ', a friendly reminder from Laurel Fork Septic: invoice ' + i.id + ' for ' + money(i.amount) + (j ? ' (' + j.service.toLowerCase() + ' on ' + fmtShort(j.date) + ')' : '') + ' is still open. Pay online at lfs.example.com/pay/' + i.id + ' or call ' + S.settings.business.phone + '. Thank you!';
    sendModal({ title: 'Resend pay link', c: c, editable: true, text: txt, email: c.optOut ? { subject: 'Invoice ' + i.id + ' · ' + money(i.amount), html: '<p>Hi ' + esc(first(c.name)) + ',</p><p>A friendly reminder that invoice <b>' + i.id + '</b> for <b>' + money(i.amount) + '</b> is still open.</p><a class="email__cta" href="#" onclick="return false">Pay ' + money(i.amount) + ' online</a>' } : null,
      onSend: function (t, ch) { i.reminders.push(nowISO()); logAct('invoice', 'Pay link resent to ' + c.name + ' (' + i.id + ')', '#/invoices?id=' + i.id); commit(); toast('Pay link sent to ' + esc(c.name) + ' by ' + ch + '.'); } });
  };
  A['inv-paid'] = function (el) {
    var i = invById(el.dataset.id), c = cust(i.customerId), row = el.closest('tr');
    var done = function () { i.status = 'paid'; i.paidAt = nowISO(); S.paidRecent.unshift({ customerId: c.id, amount: i.amount, at: i.paidAt });
      logAct('invoice', 'Payment received from ' + c.name + ' · ' + money(i.amount), '#/invoices'); commit();
      toast('Marked paid: ' + esc(c.name) + ' · ' + money(i.amount) + '.', { undo: function () { i.status = 'unpaid'; delete i.paidAt; S.paidRecent.shift(); commit(); } }); };
    if (row) { row.classList.add('is-gone'); setTimeout(done, 180); } else done();
  };
  A['inv-note'] = function (el) { UI.lateOpen = UI.lateOpen === el.dataset.id ? null : el.dataset.id; render(false); var f = $('#late-' + el.dataset.id); if (f) f.focus(); };
  A['inv-note-save'] = function (el) {
    var i = invById(el.dataset.id), v = $('#late-' + i.id).value.trim();
    if (!v) return toast('Type a note first.', { warn: true });
    (i.notes = i.notes || []).push({ at: nowISO(), text: v }); UI.lateOpen = null; logAct('note', 'Late note on ' + i.id + ': ' + v, '#/invoices?id=' + i.id); commit(); toast('Note added to ' + i.id + '.');
  };
  // maintenance
  A['maint-filter'] = function (el) { UI.maintFilter = el.dataset.v; render(false); };
  function remind(c, by) { c.reminded = { at: nowISO(), by: by }; }
  A['maint-remind'] = function (el) {
    var c = cust(el.dataset.id), txt = reminderMsg(c);
    sendModal({ title: 'Pump-out reminder', c: c, editable: true, text: txt, reply: '1', replyNote: 'If ' + first(c.name) + ' replies 1 or 2, the job is booked on that day automatically.',
      email: c.optOut || S.settings.remindBy !== 'text' ? { subject: 'Your septic tank is due for a pump-out', html: '<p>Hi ' + esc(first(c.name)) + ',</p><p>' + esc(txt.replace(/Reply 1.*?or call/, 'Book online or call').replace(/^Hi [^,]+, /, '')) + '</p><a class="email__cta" href="#" onclick="return false">Pick a day</a>' } : null,
      onSend: function (t, ch) { remind(c, ch); logAct('reminder', 'Pump-out reminder sent to ' + c.name + ' by ' + ch, '#/maintenance'); commit(); toast('Reminder sent to ' + esc(c.name) + ' by ' + ch + '.'); } });
  };
  A['maint-bulk'] = function () {
    var ids = Object.keys(UI.maintSel).filter(function (k) { return UI.maintSel[k]; }), ml = maintList(), sent = 0, emailed = [];
    ml.forEach(function (c) { if (ids.indexOf(c.id) < 0) return; var by = c.optOut ? 'email' : 'text'; if (c.optOut) emailed.push(first(c.name)); remind(c, by); sent++; });
    UI.maintSel = {};
    if (!sent) return toast('Select some customers first.', { warn: true });
    logAct('reminder', 'Pump-out reminders sent to ' + plural(sent, 'customer'), '#/maintenance'); commit();
    toast('Sent ' + plural(sent, 'reminder') + (emailed.length ? ' (' + emailed.join(', ') + ' by email: opted out of texts)' : '') + '.');
  };
  A['maint-book'] = function (el) {
    var c = cust(el.dataset.id), k = 'm:' + c.id; delete UI.pick[k];
    openModal(modalHead('Book ' + esc(c.name), esc(addrOf(c)) + ' · ' + num(c.tank) + ' gal · pump-out ' + money(totalOf(c.tank > 1000 ? [{ code: 'pump', qty: 1 }, { code: 'extra500', qty: 1 }] : [{ code: 'pump', qty: 1 }]))) + '<div class="modal__body" id="pickerBox">' + picker(k, c) + '</div>', 'is-narrow');
  };
  // schedule
  A['week'] = function (el) { var v = +el.dataset.v; UI.week = v === 0 ? 0 : UI.week + v; render(false); };
  A['sched-job'] = function (el) { jobModal(jById(el.dataset.id)); };
  A['sched-move'] = function (el) { var j = jById(el.dataset.id), c = cust(j.customerId), from = j.date; j.date = el.dataset.v; j.isNew = true; closeModal(); logAct('job', c.name + ' moved from ' + fmtShort(from) + ' to ' + fmtShort(j.date), '#/schedule?id=' + j.id); commit(); toast(esc(c.name) + ' moved to ' + fmtDay(j.date) + '. ' + (c.optOut ? 'Email sent.' : 'Text sent with the new day.'), { undo: function () { j.date = from; commit(); } }); };
  // settings
  A['biz-save'] = function () { var f = $('[data-form="biz"]'); ['name', 'phone', 'email', 'address', 'hours'].forEach(function (k) { S.settings.business[k] = f.elements[k].value; }); commit(); toast('Business details saved.'); };
  A['reset-ask'] = function () {
    openModal(modalHead('Reset demo data?', 'Puts every list back to how the demo started.') + '<div class="modal__body"><p>Quotes you built, jobs you booked and invoices you marked paid will be undone. Leads sent from the website in this browser are kept.</p></div>' +
      '<div class="modal__foot"><button class="btn" type="button" data-act="modal-close">Cancel</button><button class="btn btn--primary" type="button" data-act="reset-do">' + icon('reset') + 'Reset</button></div>', 'is-narrow');
  };
  A['reset-do'] = function () { closeModal(); try { localStorage.removeItem(KEY); } catch (e) { } S = fresh(); syncWeb(false); save(); UI.maintSel = {}; UI.pick = {}; UI.inq = null; UI.quote = null; render(true); toast('Demo data reset.'); };
  // notifications
  A['notif-all'] = function () { S.notifications.forEach(function (n) { n.read = true; }); save(); renderNotif(); renderNav(parseHash().path); };
  A['notif-go'] = function (el) { var n = S.notifications.filter(function (x) { return x.id === el.dataset.id; })[0]; if (n) n.read = true; save(); closePops(); };
  // tour
  A['tour-start'] = function () { closePops(); Tour.start(); };
  A['tour-next'] = function () { Tour.step(1); };
  A['tour-prev'] = function () { Tour.step(-1); };
  A['tour-end'] = function () { Tour.end(false); };

  // change handlers
  var C = {};
  C['inq-channel'] = function (el) { UI.channel = el.value; UI.inqPicked = false; render(false); };
  C['inq-handled'] = function (el) { UI.showHandled = el.checked; render(false); };
  C['afterhours'] = A['afterhours'];
  C['maint-sel'] = function (el) { UI.maintSel[el.dataset.id] = el.checked; render(false); };
  C['maint-all'] = function (el) { var t = today(); maintList().filter(function (c) { var over = c.due < t; return UI.maintFilter === 'all' || (UI.maintFilter === 'overdue' ? over : !over); }).forEach(function (c) { UI.maintSel[c.id] = el.checked; }); render(false); };
  C['route-day'] = function (el) {
    var c = el.dataset.c, d = +el.dataset.d, arr = S.settings.routeDays[c];
    if (el.checked) { if (arr.indexOf(d) < 0) arr.push(d); } else S.settings.routeDays[c] = arr.filter(function (x) { return x !== d; });
    S.settings.routeDays[c].sort(); commit(); toast(c + ' now runs ' + routeShort(c) + '. Scheduling and reminders use the new days.');
  };
  C['lead-days'] = function (el) { S.settings.leadDays = +el.value; commit(); toast('Reminders will go out ' + el.value + ' days before the due date.'); };
  C['remind-by'] = function (el) { S.settings.remindBy = el.value; commit(); toast('Reminder channel saved.'); };
  C['on-call'] = function (el) { S.settings.onCall = el.value; commit(); toast(truck(el.value).driverFull + ' is on call. After-hours calls forward to his phone.'); };

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (el && !el.disabled && A[el.dataset.act] && el.tagName !== 'INPUT') {
      if (el.tagName === 'A' && el.dataset.act === 'modal-close') { closeModal(); return; }
      if (el.tagName !== 'A' || el.dataset.act === 'notif-go') { if (el.tagName !== 'A') e.preventDefault(); A[el.dataset.act](el, e); }
      if (el.hasAttribute('data-close-pop')) closePops();
      return;
    }
    if (e.target.closest('[data-close-pop]')) closePops();
    if (e.target.closest('.nav__a, .side__site')) A['drawer-close']();
  });
  document.addEventListener('change', function (e) { var el = e.target.closest('[data-change]'); if (el && C[el.dataset.change]) C[el.dataset.change](el, e); });

  /* ---------------- popovers: notifications, user menu ---------------- */
  function renderNotif() {
    var list = S.notifications.slice(0, 12), un = S.notifications.filter(function (x) { return !x.read; }).length;
    var ic = { emergency: ['alert', 'var(--hot-bg)', 'var(--hot)'], quote: ['approved', 'var(--ok-bg)', 'var(--ok)'], invoice: ['invoice', 'var(--warm-bg)', 'var(--warm)'], lead: ['web', '#E4ECF2', '#2C4A61'] };
    $('#notif').innerHTML = '<div class="notif__head"><b>Notifications' + (un ? ' · ' + un + ' new' : '') + '</b><button class="linkbtn" type="button" data-act="notif-all">Mark all read</button></div><div class="notif__list">' +
      (list.length ? list.map(function (n) { var k = ic[n.kind] || ic.lead; return '<a class="notif__item' + (n.read ? '' : ' is-unread') + '" href="' + esc(n.route || '#/') + '" data-act="notif-go" data-id="' + n.id + '"><span class="notif__ico" style="background:' + k[1] + ';color:' + k[2] + '">' + icon(k[0]) + '</span><span class="notif__txt">' + esc(n.text) + '<small>' + ago(n.at) + '</small></span></a>'; }).join('')
        : '<div class="sr-empty">No notifications yet.</div>') + '</div>';
  }
  function closePops() { ['#notif', '#userMenu'].forEach(function (s) { $(s).hidden = true; }); $('#bell').setAttribute('aria-expanded', 'false'); $('#userBtn').setAttribute('aria-expanded', 'false'); }
  $('#bell').addEventListener('click', function (e) { e.stopPropagation(); var p = $('#notif'), open = p.hidden; closePops(); if (open) { renderNotif(); p.hidden = false; this.setAttribute('aria-expanded', 'true'); } });
  $('#userBtn').addEventListener('click', function (e) { e.stopPropagation(); var p = $('#userMenu'), open = p.hidden; closePops(); if (open) { p.hidden = false; this.setAttribute('aria-expanded', 'true'); } });
  document.addEventListener('click', function (e) { if (!e.target.closest('.pop') && !e.target.closest('#bell') && !e.target.closest('#userBtn')) closePops(); if (!e.target.closest('#search')) closeSearch(); });

  /* ---------------- global search ---------------- */
  var qInput = $('#q'), qRes = $('#qres'), qItems = [], qOn = -1;
  function closeSearch() { qRes.hidden = true; qInput.setAttribute('aria-expanded', 'false'); }
  function hl(s, q) { var i = s.toLowerCase().indexOf(q); return i < 0 ? esc(s) : esc(s.slice(0, i)) + '<mark>' + esc(s.slice(i, i + q.length)) + '</mark>' + esc(s.slice(i + q.length)); }
  function runSearch() {
    var q = qInput.value.trim().toLowerCase(); qItems = []; qOn = -1;
    if (q.length < 2) { closeSearch(); return; }
    var groups = [['Customers', []], ['Jobs', []], ['Quotes', []], ['Invoices', []], ['Inquiries', []]];
    function has() { for (var i = 0; i < arguments.length; i++) if (String(arguments[i] || '').toLowerCase().indexOf(q) > -1) return true; return false; }
    S.customers.forEach(function (c) { if (has(c.name, c.street, c.town, c.phone, c.email, c.county)) groups[0][1].push({ ico: 'user', t: c.name, s: addrOf(c) + ' · ' + c.phone, act: function () { customerModal(c.id); } }); });
    S.jobs.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }).forEach(function (j) { var c = cust(j.customerId); if (has(j.id, c.name, j.service, c.town)) groups[1][1].push({ ico: 'truck', t: c.name + ' · ' + j.service, s: j.id + ' · ' + fmtDay(j.date) + ' · ' + STEPS[stepIdx(j.status)][1], href: j.date === today() ? '#/jobs/today?id=' + j.id : j.status === 'done' ? '#/jobs/completed?id=' + j.id : '#/schedule?id=' + j.id }); });
    S.quotes.forEach(function (x) { var c = cust(x.customerId); if (has(x.id, c.name, c.town)) groups[2][1].push({ ico: 'quote', t: x.id + ' · ' + c.name, s: money(totalOf(x.items)) + ' · ' + x.status, href: x.status === 'pending' ? '#/quotes/pending?id=' + x.id : x.status === 'approved' ? '#/quotes/approved?id=' + x.id : x.jobId ? '#/schedule?id=' + x.jobId : '#/quotes/pending' }); });
    S.invoices.forEach(function (x) { var c = cust(x.customerId); if (has(x.id, c.name)) groups[3][1].push({ ico: 'invoice', t: x.id + ' · ' + c.name, s: money(x.amount) + ' · ' + (x.status === 'paid' ? 'paid' : invAge(x) + ' days old'), href: x.status === 'unpaid' ? '#/invoices?id=' + x.id : '#/invoices' }); });
    S.inquiries.forEach(function (x) { if (has(x.name, x.address, x.phone, x.need, x.message)) groups[4][1].push({ ico: (CH[x.channel] || ['web'])[0], t: x.name, s: chName(x.channel) + ' · ' + ago(x.at) + (x.status !== 'new' ? ' · ' + x.status : ''), href: '#/inquiries?id=' + x.id }); });
    var html = '';
    groups.forEach(function (g) { if (!g[1].length) return; html += '<div class="sr-group">' + g[0] + '</div>'; g[1].slice(0, 5).forEach(function (it) { var n = qItems.length; qItems.push(it); html += '<button class="sr-item" type="button" role="option" data-n="' + n + '">' + icon(it.ico) + '<span><b>' + hl(it.t, q) + '</b><small>' + hl(it.s, q) + '</small></span></button>'; }); });
    qRes.innerHTML = html || '<div class="sr-empty">Nothing matches “' + esc(qInput.value.trim()) + '”. Try a name, road, town, phone or a number like Q2041.</div>';
    qRes.hidden = false; qInput.setAttribute('aria-expanded', 'true');
  }
  function pickResult(n) { var it = qItems[n]; if (!it) return; closeSearch(); qInput.value = ''; qInput.blur(); if (it.act) it.act(); else go(it.href); }
  qInput.addEventListener('input', runSearch);
  qInput.addEventListener('focus', function () { if (qInput.value.trim().length > 1) runSearch(); });
  qInput.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!qItems.length) return; qOn = (qOn + (e.key === 'ArrowDown' ? 1 : -1) + qItems.length) % qItems.length; $$('.sr-item', qRes).forEach(function (b, i) { b.classList.toggle('is-on', i === qOn); if (i === qOn) b.scrollIntoView({ block: 'nearest' }); }); }
    else if (e.key === 'Enter') { e.preventDefault(); pickResult(qOn < 0 ? 0 : qOn); }
    else if (e.key === 'Escape') { qInput.value = ''; closeSearch(); qInput.blur(); }
  });
  qRes.addEventListener('click', function (e) { var b = e.target.closest('.sr-item'); if (b) pickResult(+b.dataset.n); });

  /* ---------------- chart tooltips ---------------- */
  var tip = $('#tip');
  function showTip(el, x, y) {
    var p = el.getAttribute('data-tip').split('|'); tip.textContent = '';
    var b = document.createElement('b'); b.textContent = p[0]; var s = document.createElement('span'); s.textContent = p[1] || '';
    tip.appendChild(b); tip.appendChild(s); tip.hidden = false;
    var w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, x - w / 2)) + 'px'; tip.style.top = Math.max(8, y - h - 12) + 'px';
  }
  document.addEventListener('pointermove', function (e) { var el = e.target.closest && e.target.closest('[data-tip]'); if (el) showTip(el, e.clientX, e.clientY); else tip.hidden = true; });
  document.addEventListener('focusin', function (e) { var el = e.target.closest && e.target.closest('[data-tip]'); if (el) { var r = el.getBoundingClientRect(); showTip(el, r.left + r.width / 2, r.top); } else tip.hidden = true; });
  document.addEventListener('scroll', function () { tip.hidden = true; }, true);

  /* ================================================================
     TOUR: the 8 Owner Dashboard sections, in order
     ================================================================ */
  var TOUR = [
    ['/inquiries', 'New Inquiries', 'Every call, quote form, booking, Darlene chat and Facebook message lands in one inbox, already tagged hot, warm or cold, area-checked and de-duplicated. The realtor with a closing date gets answered first, not whoever called last.'],
    ['/quotes/pending', 'Pending Quotes', 'Build a quote from your own price list in under a minute, with a plain note explaining the price. One click resends it by text, so quotes stop dying in someone\'s inbox.'],
    ['/quotes/approved', 'Approved Quotes', 'Accepted work waits here until it has a date. Scheduling only offers that county\'s route days, so trucks aren\'t zig-zagging across four counties.'],
    ['/jobs/today', 'Today\'s Jobs', 'Each truck\'s day at a glance. As drivers report in, jobs move along and customers get an "on the way" text, so the office stops fielding "when are you coming?" calls.'],
    ['/emergencies', 'Emergency Requests', 'Backups are pinned with a live waiting timer. Pick the nearest truck and the customer gets an ETA text in one click, with the after-hours charge spelled out up front.'],
    ['/jobs/completed', 'Completed Jobs', 'Gallons, baffle condition and photos from every job, ready to send as a report. A finished job becomes an invoice without retyping anything.'],
    ['/invoices', 'Pending Invoices', 'See who owes what and for how long. A one-tap reminder with a pay link is usually all it takes, and promises to pay are noted right on the invoice.'],
    ['/maintenance', 'Upcoming Maintenance', 'Your repeat business: every tank coming due in the next 60 days that isn\'t booked. One text offers two route days, and a reply of 1 or 2 books the job.']
  ];
  var Tour = {
    on: false, i: 0,
    start: function () { this.on = true; this.i = 0; this.show(); },
    step: function (d) { var n = this.i + d; if (n < 0) return; if (n >= TOUR.length) return this.end(true); this.i = n; this.show(); },
    show: function () {
      var s = TOUR[this.i], el = $('#tour');
      go('#' + s[0]);
      el.innerHTML = '<div class="tour__top"><span class="tour__n">' + (this.i + 1) + ' of ' + TOUR.length + '</span><button class="tour__skip" type="button" data-act="tour-end">Skip tour</button></div>' +
        '<h2>' + s[1] + '</h2><p>' + s[2] + '</p><div class="tour__bar" aria-hidden="true">' + TOUR.map(function (_, k) { return '<i' + (k <= Tour.i ? ' class="is-on"' : '') + '></i>'; }).join('') + '</div>' +
        '<div class="tour__nav"><span class="hint"><span class="kbd">←</span> <span class="kbd">→</span> to move · <span class="kbd">Esc</span> to close</span>' +
        (this.i ? '<button class="btn btn--sm" type="button" data-act="tour-prev">' + icon('left') + 'Back</button>' : '') +
        '<button class="btn btn--sm btn--primary" type="button" data-act="tour-next">' + (this.i === TOUR.length - 1 ? 'Finish' : 'Next') + icon('right') + '</button></div>';
      el.hidden = false;
      $$('.nav__a').forEach(function (a) { a.classList.toggle('is-tour', a.dataset.route === s[0]); });
      view.classList.add('is-tour');
    },
    end: function (finished) {
      this.on = false; $('#tour').hidden = true; view.classList.remove('is-tour');
      $$('.nav__a.is-tour').forEach(function (a) { a.classList.remove('is-tour'); });
      if (finished) { go('#/'); toast('That\'s the tour. Everything here works on demo data, so click around.'); }
    }
  };
  var _renderNav = renderNav;
  renderNav = function (p) { _renderNav(p); if (Tour.on) $$('.nav__a').forEach(function (a) { a.classList.toggle('is-tour', a.dataset.route === TOUR[Tour.i][0]); }); };

  document.addEventListener('keydown', function (e) {
    var typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement && document.activeElement.tagName);
    if (Tour.on && !typing && $('#modal').hidden) {
      if (e.key === 'ArrowRight') { e.preventDefault(); Tour.step(1); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); Tour.step(-1); return; }
      if (e.key === 'Escape') { Tour.end(false); return; }
    }
    if (e.key === 'Escape') { if (!$('#modal').hidden) closeModal(); closePops(); A['drawer-close'](); }
    if (e.key === '/' && !typing) { e.preventDefault(); qInput.focus(); }
  });

  /* ---------------- boot ---------------- */
  function fitPlaceholder() { qInput.placeholder = window.innerWidth <= 720 ? 'Search' : 'Search customers, jobs, quotes, invoices'; }
  fitPlaceholder(); window.addEventListener('resize', fitPlaceholder);
  load();
  syncWeb(false);
  save();
  window.addEventListener('hashchange', function () { render(true); });
  window.addEventListener('storage', function (e) { if (e.key === INBOX && syncWeb(true)) render(false); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && syncWeb(true)) render(false); });
  setInterval(tickTimers, 1000);
  render(true);
})();
