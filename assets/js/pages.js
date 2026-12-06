/* Laurel Fork Septic: inner-page tools. Each block runs only if its element is on the page.
   1. County map            (#cmap, service-areas.html)
   2. Price estimator       (#est, quote.html)
   3. Emergency status + call-back form (#sosStatus, #sosForm, emergency.html)
   4. Gallery filter + lightbox (#gal, gallery.html)
   5. Review filters        (#rwall, reviews.html)
   6. FAQ search            (#fq, faq.html)
   7. Contact hours + message form (#hours, #contactForm, contact.html)
   8. Booking calendar      (#bPanel, booking.html)
   Leads from every form go through LF_leads.capture() (leads.js), same as the homepage. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = window.LF_escape || function (s) { return String(s); };
  var toast = window.LF_toast || function () {};
  var now = new Date();
  var params = new URLSearchParams(location.search);

  function officeOpen(d) {
    var day = d.getDay(), h = d.getHours() + d.getMinutes() / 60;
    if (day >= 1 && day <= 5) return h >= 7 && h < 18;
    if (day === 6) return h >= 8 && h < 12;
    return false;
  }
  function validate(form, names) {
    var bad = [];
    names.forEach(function (n) {
      var el = form.elements[n], v = (el.value || '').trim();
      var ok = n === 'phone' ? v.replace(/\D/g, '').length >= 10 : v.length > 1;
      el.classList.toggle('invalid', !ok);
      if (!ok) bad.push(el);
    });
    if (bad.length) bad[0].focus();
    return !bad.length;
  }

  /* ---------- 1. County map ---------- */
  var cmap = $('#cmap');
  if (cmap) {
    var COUNTIES = {
      Buncombe: { days: 'Mondays, Wednesdays and Fridays', eta: 'Usually 1 to 2 hours', truck: 'Truck 1 · Ray', towns: ['Asheville', 'Fairview', 'Weaverville', 'Black Mountain', 'Swannanoa', 'Candler', 'Leicester', 'Arden', 'Barnardsville', 'Woodfin'], see: ['Original 1950s–70s concrete tanks around Asheville, often with broken inlet baffles', 'Tanks under porch additions and driveways', 'Steep drives in Fairview and Barnardsville: we run hose'] },
      Henderson: { days: 'Tuesdays and Thursdays', eta: 'Usually 2 to 3 hours', truck: 'Truck 2 · Dustin', towns: ['Hendersonville', 'Fletcher', 'Mills River', 'Flat Rock', 'Etowah', 'Horse Shoe', 'Mountain Home', 'Laurel Park'], see: ['Lots of home-sale inspections with tight closing dates', '1980s–90s subdivisions with tanks due for a close look', 'Farm houses with more than one tank'] },
      Haywood: { days: 'Tuesdays and Fridays', eta: 'Usually 2 to 3 hours', truck: 'Truck 3 · Luis', towns: ['Waynesville', 'Canton', 'Clyde', 'Maggie Valley', 'Lake Junaluska', 'Bethel', 'Cruso'], see: ['Cabins and short-term rentals that fill tanks fast', 'Systems in Canton and Clyde still recovering from the Helene flood', 'Gravel switchbacks: we bring the smaller truck'] },
      Madison: { days: 'Thursdays', eta: 'Usually 2½ to 3½ hours', truck: 'Truck 1 or 2', towns: ['Marshall', 'Mars Hill', 'Hot Springs', 'Walnut'], see: ['Tanks far below the house: up to 300 ft of hose', 'Rock close to the surface, shallow lids', 'Student rentals around Mars Hill, best pumped in summer'] }
    };
    var panel = $('#cpanel');
    var pick = function (name, scroll) {
      var c = COUNTIES[name]; if (!c) return;
      cmap.classList.add('has-pick');
      $$('.cty', cmap).forEach(function (g) { var on = g.dataset.county === name; g.classList.toggle('on', on); g.setAttribute('aria-pressed', on); });
      panel.innerHTML =
        '<h3>' + name + ' County</h3><span class="cpanel__days">' + c.days + '</span>' +
        '<ul class="towns">' + c.towns.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>' +
        '<h4>What we see here</h4><ul>' + c.see.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>' +
        '<h4>Emergencies</h4><p>' + c.eta + ' after you call. ' + c.truck + ' covers this side.</p>' +
        '<div class="hero__ctas" style="margin:18px 0 0"><a class="btn btn--small" href="booking.html?county=' + name + '">See open ' + name + ' days</a><a class="btn btn--ghost btn--small" href="#' + name.toLowerCase() + '">Local questions</a></div>';
      if (scroll && window.innerWidth < 1020) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    $$('.cty', cmap).forEach(function (g) {
      g.setAttribute('aria-pressed', 'false');
      g.addEventListener('click', function () { pick(g.dataset.county, true); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(g.dataset.county, true); } });
    });
    document.addEventListener('lf:county', function (e) { pick(e.detail, false); });
    pick('Buncombe', false);   // home county, so the panel isn't empty on arrival
  }

  /* ---------- 2. Price estimator ---------- */
  var est = $('#est');
  if (est) {
    var NAMES = { pump: 'Septic pump-out', inspect: 'Real estate inspection', risers: 'Risers and lids', camera: 'Line camera and jetting' };
    var NEED = { pump: 'Routine pump-out', inspect: 'Inspection for a home sale', risers: 'Riser or lid install', camera: 'Slow drains / odor' };
    var last = null;
    var money = function (n) { return '$' + Math.round(n).toLocaleString('en-US'); };
    var calcEst = function () {
      var f = est.elements, svc = f.svc.value, lines = [], total = 0, spread = 0;
      var add = function (label, amt) { lines.push([label, amt]); total += amt; };
      $$('fieldset[data-for]', est).forEach(function (fs) { fs.hidden = fs.dataset.for.split(' ').indexOf(svc) < 0; });
      if (svc === 'pump' || svc === 'inspect') {
        add(svc === 'pump' ? 'Pump-out, up to 1,000 gal' : 'Inspection with pump-out', svc === 'pump' ? 395 : 475);
        var size = f.size.value;
        if (size === '1250' || size === '1500') add('Extra 500 gal', 95);
        if (size === '2000') add('Extra 1,000 gal / second tank', 190);
        if (size === 'unknown') spread += 95;
        if (f.lids.value === 'buried') add('Dig to 2 buried lids', 90);
        if (f.lids.value === 'unknown') { add('Locate the tank and dig to lids', 165); spread += 45; }
        if (f.hose.value === 'far') add('Hose run over 150 ft', 60);
      } else if (svc === 'risers') {
        var n = +f.count.value, per = f.withPump.checked ? 270 : 310;
        add(n + ' riser' + (n > 1 ? 's' : '') + ' at ' + money(per) + (f.withPump.checked ? ' (with pump-out)' : ''), n * per);
        if (f.withPump.checked) add('Pump-out, up to 1,000 gal', 395);
      } else {
        add('Camera run and jetting, house to tank', 225);
        if (f.hose.value === 'far') add('Long run over 150 ft', 60);
        spread += 75;
      }
      if (f.when.value === 'after') add('After-hours / weekend trip charge', 150);
      var out = $('#estOut');
      out.innerHTML = '<span class="est__range">' + money(total) + (spread ? '–' + money(total + spread) : '') + '</span>' +
        '<b>' + NAMES[svc] + '</b><small>' + (spread ? 'Range because the size or the line isn\'t known yet.' : 'For a normal residential job; confirmed before we come.') + '</small>' +
        '<ul class="est__lines">' + lines.map(function (l) { return '<li><span>' + l[0] + '</span><span>' + money(l[1]) + '</span></li>'; }).join('') + '</ul>';
      last = { svc: svc, text: NAMES[svc] + ': ' + money(total) + (spread ? '–' + money(total + spread) : '') + ' (' + lines.map(function (l) { return l[0]; }).join(', ') + ')' };
    };
    est.addEventListener('change', calcEst);
    calcEst();
    $('#estUse').addEventListener('click', function () {
      if (!last) return;
      var after = est.elements.when.value === 'after';
      if (window.LF_fillQuote) window.LF_fillQuote(after ? 'emergency' : NEED[last.svc], 'Estimator: ' + last.text);
      var hid = $('#estField'); if (hid) hid.value = last.text;
      $('#quoteForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(function () { var n = $('#quoteForm').elements.name; if (n) n.focus({ preventScroll: true }); }, 500);
      toast('Added the estimate to your request.');
    });
  }

  /* ---------- 3. Emergency page ---------- */
  var sos = $('#sosStatus');
  if (sos) {
    var open = officeOpen(now);
    var night = !open;
    sos.lastChild.textContent = night ? ' On-call driver answering now' : ' Front desk answering now';
    $('#sosWho').textContent = night
      ? 'It\'s outside office hours, so your call goes straight to tonight\'s on-call driver. After-hours trip charge: $150.'
      : 'The front desk picks up and sends the nearest truck. No extra charge during office hours.';
  }
  var sosForm = $('#sosForm');
  if (sosForm) sosForm.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validate(sosForm, ['name', 'phone', 'address'])) { toast('Please add your name, mobile number and address.'); return; }
    var d = Object.fromEntries(new FormData(sosForm).entries());
    var lead = window.LF_leads.capture({ channel: 'emergency call-back', name: d.name, phone: d.phone, address: d.address, need: 'emergency', notes: d.symptom + (d.notes ? '. ' + d.notes : ''), pref: 'call' });
    var done = $('#sosDone');
    done.innerHTML = '<h3>Sent to the on-call driver</h3><p>Expect a call or text at <b>' + esc(d.phone) + '</b> within about 15 minutes.</p>' +
      (lead.area.status === 'out' ? '<p>That address looks outside our usual area. We\'ll still call and tell you honestly if we can get there.</p>' : (lead.area.county ? '<p>' + esc(lead.area.county) + ' County: usually ' + ({ Buncombe: '1–2', Henderson: '2–3', Haywood: '2–3', Madison: '2½–3½' })[lead.area.county] + ' hours to get there.</p>' : '')) +
      '<p>If sewage is coming into the house, call <a href="tel:+18285550142">(828) 555-0142</a> now.</p>';
    done.hidden = false;
    $$('input, select, textarea, button[type=submit]', sosForm).forEach(function (el) { el.disabled = true; });
  });

  /* ---------- 4. Gallery ---------- */
  var gal = $('#gal');
  if (gal) {
    var items = $$('.gal__item', gal), filt = $('#galFilters');
    filt.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      $$('button', filt).forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
      items.forEach(function (it) { it.classList.toggle('is-hidden', b.dataset.f !== 'all' && it.dataset.cat !== b.dataset.f); });
    });
    var lb = $('#lb'), cur = 0, opener = null;
    var visible = function () { return items.filter(function (it) { return !it.classList.contains('is-hidden'); }); };
    var show = function (i) {
      var list = visible(); if (!list.length) return;
      cur = (i + list.length) % list.length;
      var btn = $('button', list[cur]), img = $('img', btn);
      $('#lbImg').src = img.src; $('#lbImg').alt = img.alt;
      $('#lbTitle').textContent = btn.dataset.title;
      $('#lbWhere').textContent = btn.dataset.where;
      $('#lbJob').textContent = btn.dataset.job;
      $('#lbNotes').textContent = btn.dataset.notes;
      $('#lbLink').href = btn.dataset.link; $('#lbLink').textContent = btn.dataset.cta;
      $('#lbCount').textContent = (cur + 1) + ' of ' + list.length;
    };
    gal.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-i]'); if (!b) return;
      opener = b;
      show(visible().indexOf(b.closest('.gal__item')));
      lb.hidden = false; document.body.style.overflow = 'hidden';
      $('#lbClose').focus();
    });
    var close = function () { lb.hidden = true; document.body.style.overflow = ''; if (opener) opener.focus(); };
    $('#lbClose').addEventListener('click', close);
    $('#lbPrev').addEventListener('click', function () { show(cur - 1); });
    $('#lbNext').addEventListener('click', function () { show(cur + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb || e.target.classList.contains('lb__stage')) close(); });
    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') show(cur - 1);
      if (e.key === 'ArrowRight') show(cur + 1);
    });
  }

  /* ---------- 5. Reviews ---------- */
  var wall = $('#rwall');
  if (wall) {
    var cards = $$('.rcard', wall), rf = $('#rfilters');
    var apply = function () {
      var val = function (n) { return $('select[name=' + n + ']', rf).value; };
      var svc = val('svc'), county = val('county'), sort = val('sort'), n = 0;
      cards.forEach(function (c) {
        var ok = (!svc || c.dataset.svc === svc) && (!county || c.dataset.county === county);
        c.classList.toggle('is-hidden', !ok); if (ok) n++;
      });
      cards.slice().sort(function (a, b) {
        return sort === 'low' ? (a.dataset.stars - b.dataset.stars) || (a.dataset.age - b.dataset.age) : a.dataset.age - b.dataset.age;
      }).forEach(function (c) { wall.appendChild(c); });
      $('#rcount').textContent = 'Showing ' + n + ' review' + (n === 1 ? '' : 's');
      $('#rempty').hidden = n > 0;
    };
    rf.addEventListener('change', apply);
    apply();
  }

  /* ---------- 6. FAQ search ---------- */
  var fq = $('#fq');
  if (fq) {
    var qs = $$('.fgroup details');
    qs.forEach(function (d) { d.dataset.q = $('summary', d).textContent; d.dataset.a = $('p', d).innerHTML; });
    var run = function () {
      var term = fq.value.trim().toLowerCase(), shown = 0;
      var re = term.length > 1 ? new RegExp('(' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig') : null;
      qs.forEach(function (d) {
        var text = (d.dataset.q + ' ' + d.dataset.a.replace(/<[^>]+>/g, '')).toLowerCase();
        var hit = !term || term.split(/\s+/).every(function (w) { return text.indexOf(w) >= 0; });
        d.classList.toggle('is-hidden', !hit);
        $('summary', d).innerHTML = re ? esc(d.dataset.q).replace(re, '<mark>$1</mark>') : esc(d.dataset.q);
        if (hit) shown++;
        if (term && hit && shown <= 3) d.open = true;
        if (!term) d.open = false;
      });
      $$('.fgroup').forEach(function (g) { g.classList.toggle('is-hidden', !$$('details:not(.is-hidden)', g).length); });
      $('#fempty').hidden = shown > 0;
      $('#fcount').textContent = term ? shown + ' of ' + qs.length + ' questions match "' + fq.value.trim() + '"' : qs.length + ' questions';
    };
    fq.addEventListener('input', run);
    if (params.get('q')) { fq.value = params.get('q'); run(); }
    $('#askDarlene').addEventListener('click', function () {
      var l = document.getElementById('chatLaunch'); if (l) l.click();
      var inp = document.getElementById('chatInput');
      if (inp && fq.value.trim()) setTimeout(function () { inp.value = fq.value.trim(); inp.focus(); }, 80);
    });
  }

  /* ---------- 7. Contact ---------- */
  var hours = $('#hours');
  if (hours) {
    var row = $('tr[data-d="' + now.getDay() + '"]', hours); if (row) row.classList.add('today');
    var pill = $('#openPill');
    if (officeOpen(now)) pill.textContent = 'Office open now';
    else { pill.classList.add('closed'); pill.textContent = 'Office closed now · emergency line open'; }
  }
  var cform = $('#contactForm');
  if (cform) cform.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validate(cform, ['name', 'phone', 'message'])) { toast('Please add your name, phone number and a message.'); return; }
    var d = Object.fromEntries(new FormData(cform).entries());
    window.LF_leads.capture({ channel: 'contact form', name: d.name, phone: d.phone, email: d.email, address: d.address, need: 'Message: ' + d.topic.toLowerCase(), notes: d.topic, message: d.message, pref: d.email ? 'email' : 'text' });
    var done = $('#contactDone');
    done.innerHTML = '<h3>Thanks, ' + esc(d.name.split(/\s+/)[0]) + '.</h3><p>' + (officeOpen(now) ? 'Someone from the office will get back to you today.' : 'The office is closed right now; we\'ll answer first thing next business morning.') + '</p>';
    done.hidden = false;
    cform.reset();
  });

  /* ---------- 8. Booking calendar ---------- */
  var bPanel = $('#bPanel');
  if (bPanel) {
    var SERVICES = [
      { id: 'pumping', name: 'Septic pump-out', note: 'Tanks up to 1,000 gal', price: 395, need: 'Routine pump-out', mins: 90 },
      { id: 'inspection', name: 'Home-sale inspection', note: 'Pump-out + written report', price: 475, need: 'Inspection for a home sale', mins: 150 },
      { id: 'risers', name: 'Pump-out + risers', note: '2 risers set during the pump-out', price: 935, need: 'Riser or lid install', mins: 180 },
      { id: 'camera', name: 'Line camera & jetting', note: 'Slow drains, roots, backups', price: 225, need: 'Slow drains / odor', mins: 90 },
      { id: 'flood', name: 'Storm / flood check', note: 'Pump-out and full check after flooding', price: 395, need: 'Routine pump-out', mins: 120 },
      { id: 'drainfield', name: 'Drainfield look', note: 'Free with a pump-out', price: 0, need: 'Drainfield problem', mins: 120 }
    ];
    var ROUTE = { Buncombe: [1, 3, 5], Henderson: [2, 4], Haywood: [2, 5], Madison: [4] };
    var WINDOWS = ['8–10am', '10am–noon', '1–3pm', '3–5pm'];
    var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var st = { step: 0, svc: null, town: '', county: null, date: null, win: null, view: null };
    var stepsEl = $$('#bSteps li');
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // simple seeded "how busy is that day" so the demo calendar looks lived-in but stays stable
    var seed = function (d, k) { var x = Math.sin((d.getFullYear() * 400 + d.getMonth() * 32 + d.getDate()) * 12.9898 + (k || 0) * 78.233) * 43758.5453; return x - Math.floor(x); };
    var openWins = function (d) {
      return WINDOWS.filter(function (_, i) { return seed(d, i + 1) > 0.38; });
    };
    var dayOpen = function (d) {
      if (!st.county) return false;
      var min = new Date(today); min.setDate(min.getDate() + 1);
      var max = new Date(today); max.setDate(max.getDate() + 62);
      return d >= min && d <= max && ROUTE[st.county].indexOf(d.getDay()) >= 0 && openWins(d).length > 0;
    };
    var fmt = function (d) { return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }); };
    var short = function (d) { return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); };

    var summary = function () {
      var s = SERVICES.filter(function (x) { return x.id === st.svc; })[0];
      var rows = [['Service', s ? s.name + (s.price ? ' · from $' + s.price : ' · free') : 'Not picked yet']];
      if (st.county) rows.push(['Where', (st.town ? st.town + ', ' : '') + st.county + ' County']);
      if (st.date) rows.push(['Day', fmt(st.date)]);
      if (st.win) rows.push(['Arrival window', st.win]);
      $('#bSumList').innerHTML = rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('');
    };
    var setStep = function (n) {
      st.step = n;
      stepsEl.forEach(function (li, i) { li.className = i < n ? 'done' : i === n ? 'on' : ''; });
      [renderSvc, renderDay, renderTime, renderDetails][n]();
      summary();
      if (window.scrollY > bPanel.getBoundingClientRect().top + window.scrollY - 40) bPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    var nav = function (backLabel, nextLabel, nextOk) {
      return '<div class="bnav">' + (backLabel ? '<button class="btn btn--ghost btn--small" type="button" data-go="back">' + backLabel + '</button>' : '<span></span>') +
        '<button class="btn btn--small" type="button" data-go="next"' + (nextOk ? '' : ' disabled style="opacity:.45;cursor:not-allowed"') + '>' + nextLabel + '</button></div>';
    };

    function renderSvc() {
      bPanel.innerHTML = '<h2>What do you need?</h2><p>Sewage backing up right now? Don\'t book: <a href="tel:+18285550142">call (828) 555-0142</a>.</p>' +
        '<div class="svc-pick">' + SERVICES.map(function (s) {
          return '<button type="button" data-svc="' + s.id + '" aria-pressed="' + (st.svc === s.id) + '"><b>' + s.name + '</b><span>' + s.note + '</span><em>' + (s.price ? '$' + s.price : 'Free') + '</em></button>';
        }).join('') + '</div>' +
        '<form class="bwhere" id="bWhere"><input id="bTown" placeholder="Your town or ZIP, e.g. Weaverville" value="' + esc(st.town) + '" aria-label="Town or ZIP code" autocomplete="address-level2"><button class="btn btn--ghost btn--small" type="submit">Check</button></form>' +
        '<p class="bwhere__out" id="bWhereOut" aria-live="polite"></p>' + nav(null, 'Pick a day →', true);
      if (st.county) whereMsg(true);
    }
    function whereMsg(ok, txt) {
      var o = $('#bWhereOut'); if (!o) return;
      o.className = 'bwhere__out ' + (ok ? 'ok' : 'no');
      o.innerHTML = ok ? '✓ ' + st.county + ' County: trucks are there ' + window.LF_AREAS[st.county].days.toLowerCase() + '.' : txt;
    }
    function checkTown(v) {
      var r = window.LF_lookupArea(v);
      st.town = v.trim(); st.county = null; st.date = null; st.win = null;
      if (r && r.county) { st.county = r.county; st.town = st.town.replace(/\b\w/g, function (c) { return c.toUpperCase(); }); whereMsg(true); }
      else if (r && r.nearby) whereMsg(false, 'That\'s just outside our regular routes. Call <a href="tel:+18285550142">(828) 555-0142</a> and we\'ll find a day a truck is nearby.');
      else whereMsg(false, 'We couldn\'t match that town. Try a nearby town or your ZIP, or call <a href="tel:+18285550142">(828) 555-0142</a>.');
      renderNavState(); summary();
    }
    function renderNavState() {
      var n = $('[data-go="next"]', bPanel); if (!n) return;
      var ok = st.step === 0 ? true : st.step === 1 ? !!st.date : st.step === 2 ? !!st.win : true;
      n.disabled = !ok; n.style.opacity = ok ? '' : '.45'; n.style.cursor = ok ? '' : 'not-allowed';
    }

    function renderDay() {
      var v = st.view || new Date(today.getFullYear(), today.getMonth(), 1);
      st.view = v;
      var first = new Date(v.getFullYear(), v.getMonth(), 1), startPad = first.getDay();
      var days = new Date(v.getFullYear(), v.getMonth() + 1, 0).getDate();
      var minView = new Date(today.getFullYear(), today.getMonth(), 1), maxView = new Date(today.getFullYear(), today.getMonth() + 2, 1);
      var cells = DOW.map(function (d) { return '<div class="cal__dow">' + d + '</div>'; }).join('');
      for (var i = 0; i < startPad; i++) cells += '<span></span>';
      for (var dnum = 1; dnum <= days; dnum++) {
        var d = new Date(v.getFullYear(), v.getMonth(), dnum), ok = dayOpen(d), n = ok ? openWins(d).length : 0;
        var sel = st.date && d.getTime() === st.date.getTime();
        var isToday = d.getTime() === today.getTime();
        cells += ok
          ? '<button type="button" class="cal__day open' + (n === 1 ? ' few' : '') + (isToday ? ' today' : '') + '" data-d="' + d.getTime() + '" aria-pressed="' + sel + '" aria-label="' + fmt(d) + ', ' + n + ' arrival window' + (n > 1 ? 's' : '') + ' open">' + dnum + '<small>' + (n === 1 ? '1 left' : n + ' open') + '</small></button>'
          : '<span class="cal__day' + (isToday ? ' today' : '') + '" aria-hidden="true">' + dnum + '</span>';
      }
      bPanel.innerHTML = '<div class="cal__head"><h3>' + MONTH[v.getMonth()] + ' ' + v.getFullYear() + '</h3><div class="cal__nav">' +
        '<button type="button" data-m="-1" aria-label="Previous month"' + (v <= minView ? ' disabled' : '') + '>‹</button>' +
        '<button type="button" data-m="1" aria-label="Next month"' + (v >= maxView ? ' disabled' : '') + '>›</button></div></div>' +
        '<p style="color:var(--muted);font-size:.92rem;margin-top:-4px">Open days are ' + st.county + ' route days (' + window.LF_AREAS[st.county].days + ').</p>' +
        '<div class="cal" role="group" aria-label="Choose a day">' + cells + '</div>' +
        '<div class="cal__legend"><span>Open</span><span class="k-few">Last window left</span><span class="k-closed">Not a route day / full</span></div>' +
        nav('← Back', 'Pick a time →', !!st.date);
    }

    function renderTime() {
      var open = openWins(st.date);
      bPanel.innerHTML = '<h2>' + fmt(st.date) + '</h2><p>Pick a two-hour arrival window. The driver texts about 30 minutes before.</p>' +
        '<div class="wins">' + WINDOWS.map(function (w) {
          var ok = open.indexOf(w) >= 0;
          return '<button type="button" data-w="' + w + '" aria-pressed="' + (st.win === w) + '"' + (ok ? '' : ' disabled') + '><b>' + w + '</b><span>' + (ok ? 'Open' : 'Booked') + '</span></button>';
        }).join('') + '</div>' + nav('← Back', 'Your details →', !!st.win);
    }

    function renderDetails() {
      bPanel.innerHTML = '<h2>Last bit: your details</h2><p>We\'ll text the confirmation to your mobile.</p>' +
        '<form id="bForm" class="qform" style="box-shadow:none;border:0;padding:0" novalidate><div class="qform__grid">' +
        '<label>Name<input name="name" autocomplete="name" required></label>' +
        '<label>Mobile<input name="phone" type="tel" autocomplete="tel" required></label>' +
        '<label class="wide">Service address<input name="address" autocomplete="street-address" required placeholder="Street address, ' + esc(st.town || 'town') + '"></label>' +
        '<label>Tank size<select name="tank"><option>Not sure</option><option>750 gal</option><option>1,000 gal</option><option>1,250 gal</option><option>1,500 gal</option><option>More than one tank</option></select></label>' +
        '<label>Last pumped<select name="lastPumped"><option>Not sure</option><option>Within 2 years</option><option>2–4 years ago</option><option>5+ years ago</option><option>Never, as far as I know</option></select></label>' +
        '<label class="wide">Anything the driver should know?<textarea name="notes" rows="3" placeholder="Gate code, dogs, steep driveway, where the lids are, closing date"></textarea></label>' +
        '<label class="wide">Email (optional, for the report)<input name="email" type="email" autocomplete="email"></label>' +
        '</div></form>' + nav('← Back', 'Confirm booking', true);
    }

    function confirmBooking() {
      var f = $('#bForm');
      if (!validate(f, ['name', 'phone', 'address'])) { toast('Please add your name, mobile number and address.'); return; }
      var d = Object.fromEntries(new FormData(f).entries());
      var s = SERVICES.filter(function (x) { return x.id === st.svc; })[0];
      var slot = short(st.date) + ', ' + st.win;
      var addr = /,/.test(d.address) || !st.town ? d.address : d.address + ', ' + st.town;
      var lead = window.LF_leads.capture({ channel: 'booking calendar', name: d.name, phone: d.phone, email: d.email, address: addr, need: s.need, lastPumped: d.lastPumped, notes: [s.name, d.tank !== 'Not sure' ? d.tank : '', d.notes].filter(Boolean).join('. '), slot: slot, pref: 'text', service: s.name });
      var ref = 'LF-' + (st.date.getMonth() + 1) + st.date.getDate() + '-' + lead.id.slice(-4).toUpperCase();
      var first = esc(d.name.trim().split(/\s+/)[0]);
      stepsEl.forEach(function (li) { li.className = 'done'; });
      bPanel.innerHTML = '<div class="bdone"><div class="bdone__tick">✓</div><h2>You\'re booked, ' + first + '</h2>' +
        '<p>' + esc(s.name) + ' on <b>' + fmt(st.date) + '</b>, arriving <b>' + st.win + '</b>. Reference ' + ref + '.</p>' +
        (lead.duplicateOf ? '<p>We already had a request from you, so we\'ve joined them up. You\'ll only hear from us once.</p>' : '') +
        '<div class="phone" aria-label="The confirmation text you\'ll get"><div class="phone__top"><span>Laurel Fork Septic</span><small>Text message</small></div>' +
        '<div class="bubble in">Hi ' + first + ', you\'re booked: ' + esc(s.name.toLowerCase()) + ', ' + short(st.date) + ', ' + st.win + ' at ' + esc(addr) + '. Ref ' + ref + '. Reply 3 to change it, STOP to opt out.</div>' +
        '<div class="bubble in bubble--small">The day before: driver\'s name and a reminder to put pets inside.</div></div>' +
        '<div class="hero__ctas" style="justify-content:center"><button class="btn btn--small ical" type="button" id="bIcs">Add to my calendar</button><button class="btn btn--ghost btn--small" type="button" id="bAgain">Book another</button></div>' +
        '<p class="note">This is a demo calendar: no real appointment was made.</p></div>';
      $('#bIcs').addEventListener('click', function () {
        var h = { '8–10am': 8, '10am–noon': 10, '1–3pm': 13, '3–5pm': 15 }[st.win];
        var p = function (n) { return (n < 10 ? '0' : '') + n; };
        var dt = function (hh) { return st.date.getFullYear() + p(st.date.getMonth() + 1) + p(st.date.getDate()) + 'T' + p(hh) + '0000'; };
        var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Laurel Fork Septic//Booking//EN', 'BEGIN:VEVENT', 'UID:' + ref + '@laurelforkseptic.example', 'DTSTAMP:' + dt(h).replace(/T\d+/, 'T000000'), 'DTSTART:' + dt(h), 'DTEND:' + dt(h + 2),
          'SUMMARY:Laurel Fork Septic: ' + s.name, 'LOCATION:' + addr.replace(/,/g, '\\,'), 'DESCRIPTION:Arrival window ' + st.win + '. Ref ' + ref + '. Call (828) 555-0142 to change.', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
        var a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
        a.download = 'laurel-fork-' + ref + '.ics'; document.body.appendChild(a); a.click(); a.remove();
        toast('Calendar file downloaded.');
      });
      $('#bAgain').addEventListener('click', function () { st = { step: 0, svc: null, town: '', county: null, date: null, win: null, view: null }; setStep(0); });
    }

    bPanel.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t || t.disabled) return;
      if (t.dataset.svc) { st.svc = t.dataset.svc; $$('[data-svc]', bPanel).forEach(function (b) { b.setAttribute('aria-pressed', b === t); }); renderNavState(); summary(); if (!st.county) $('#bTown').focus(); return; }
      if (t.dataset.m) { st.view = new Date(st.view.getFullYear(), st.view.getMonth() + (+t.dataset.m), 1); renderDay(); return; }
      if (t.dataset.d) { st.date = new Date(+t.dataset.d); st.win = null; $$('.cal__day[aria-pressed]', bPanel).forEach(function (b) { b.setAttribute('aria-pressed', b === t); }); renderNavState(); summary(); return; }
      if (t.dataset.w) { st.win = t.dataset.w; $$('[data-w]', bPanel).forEach(function (b) { b.setAttribute('aria-pressed', b === t); }); renderNavState(); summary(); return; }
      if (t.dataset.go === 'back') { setStep(st.step - 1); return; }
      if (t.dataset.go === 'next') {
        if (st.step === 0) {
          var town = $('#bTown');
          if (!st.county && town && town.value.trim()) checkTown(town.value);
          if (!st.svc) { toast('Pick a service first.'); return; }
          if (!st.county) { toast('Enter your town or ZIP so we can show that county\'s days.'); $('#bTown').focus(); return; }
          if (st.date && st.view) { /* keep */ } else {
            // jump the calendar to the month of the first open day
            var probe = new Date(today); for (var k = 0; k < 62; k++) { probe.setDate(probe.getDate() + 1); if (dayOpen(probe)) break; }
            st.view = new Date(probe.getFullYear(), probe.getMonth(), 1);
          }
        }
        if (st.step === 3) { confirmBooking(); return; }
        setStep(st.step + 1);
      }
    });
    bPanel.addEventListener('submit', function (e) {
      if (e.target.id === 'bWhere') { e.preventDefault(); checkTown($('#bTown').value); }
      if (e.target.id === 'bForm') { e.preventDefault(); confirmBooking(); }
    });

    // Deep links: booking.html?service=pumping&county=Henderson
    var sp = params.get('service'); if (sp && SERVICES.some(function (s) { return s.id === sp; })) st.svc = sp;
    var cp = params.get('county'); if (cp && ROUTE[cp]) { st.county = cp; st.town = ''; }
    setStep(0);
  }
})();
