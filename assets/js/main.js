/* Laurel Fork Septic: shared site behaviour (every page).
   Each block runs only when its element is on the page:
   toast, header + mobile nav, footer year, due-date calculator (#dueCalc), service-area lookup
   (LF_lookupArea, used by the checker, leads and chat), area checker (#areaCheck), next open slots
   (#slots) and the quote form (#quoteForm, also pre-filled from ?need=…&notes=… in the URL). */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var now = new Date();
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  window.LF_escape = escapeHtml;

  /* ---------- toast ---------- */
  var toastEl = $('#toast'), toastT;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.hidden = true; }, 3600);
  }
  window.LF_toast = toast;

  /* Links to anything not built yet */
  $$('[data-todo]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      toast('The ' + a.dataset.todo + ' page isn\'t up yet. Please call (828) 555-0142.');
    });
  });

  /* ---------- header + mobile nav ---------- */
  var head = $('.site-head');
  if (head) window.addEventListener('scroll', function () { head.classList.toggle('is-stuck', window.scrollY > 40); }, { passive: true });

  var toggle = $('.nav-toggle'), nav = $('#nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', open);
    });
    $$('a', nav).forEach(function (a) {
      a.addEventListener('click', function () { nav.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); });
    });
  }

  var yr = $('#yr'); if (yr) yr.textContent = now.getFullYear();

  /* ---------- "When are you due?" calculator ----------
     Years between pump-outs by tank size × people (Penn State Extension style table). */
  var TABLE = {
    750:  [9.1, 4.2, 2.6, 1.8, 1.3, 1.0],
    1000: [12.4, 5.9, 3.7, 2.6, 2.0, 1.5],
    1250: [15.6, 7.5, 4.8, 3.4, 2.6, 2.0],
    1500: [18.9, 9.1, 5.9, 4.2, 3.3, 2.6]
  };
  window.LF_pumpTable = TABLE;
  var form = $('#dueCalc');
  if (form) {
    var out = $('#dueOut'), save = $('#dueSave'), lastSel = $('#lastYear');
    var y = now.getFullYear(), dueText = '';
    lastSel.innerHTML = '<option value="">Not sure</option>' +
      Array.from({ length: 12 }, function (_, i) { return '<option' + (i === 3 ? ' selected' : '') + '>' + (y - i) + '</option>'; }).join('') +
      '<option value="old">Before ' + (y - 11) + '</option>';

    var calc = function () {
      var f = form.elements;
      var tank = f.tank.value, people = Math.min(+f.people.value || 2, 6), last = f.last.value;
      var size = tank === 'unknown' ? 1000 : +tank;
      var yrs = TABLE[size][people - 1];
      if (f.disposal.checked) yrs *= 0.75;
      var shown = Math.max(1, Math.min(yrs, 5));           // we still like eyes on it every 5 yrs
      var nice = shown >= 4.75 ? '5' : shown < 1.25 ? '1' : (Math.round(shown * 2) / 2).toString();
      var html = 'For your household, plan on pumping about <b>every ' + nice + ' year' + (nice === '1' ? '' : 's') + '</b>.';

      if (yrs > 5) html += ' Your tank could likely go longer, but we recommend an inspection at least every five years.';
      if (tank === 'unknown') html += ' This assumes a 1,000-gallon tank, the most common size in this area. We\'ll confirm the size on the first visit.';

      if (last === 'old') {
        html += '<br><b>You\'re overdue.</b> We recommend scheduling a pump-out soon.';
      } else if (last) {
        var dueAt = new Date(+last, 4, 1);                  // assume spring if we don't know the month
        dueAt.setMonth(dueAt.getMonth() + Math.round(shown * 12));
        if (dueAt < now) html += '<br>Based on ' + last + ', you were due around <b>' + MONTHS[dueAt.getMonth()] + ' ' + dueAt.getFullYear() + '</b>. We recommend scheduling soon.';
        else html += '<br>Based on ' + last + ', you\'re due around <b>' + MONTHS[dueAt.getMonth()] + ' ' + dueAt.getFullYear() + '</b>. We can send you a reminder.';
      } else {
        html += '<br>If we\'ve pumped your tank before, we have the date on file. Call the office or ask in the chat.';
      }
      out.innerHTML = html;
      save.hidden = false;
      dueText = 'Reminder estimate: every ' + nice + ' yr, ' + (size === 1000 && tank === 'unknown' ? 'tank size unknown' : size + ' gal') + ', ' + people + (people === 6 ? '+' : '') + ' people' + (f.disposal.checked ? ', garbage disposal' : '') + (last ? ', last pumped ' + (last === 'old' ? 'before ' + (y - 11) : last) : '');
    };
    form.addEventListener('change', calc);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var tel = $('input[type=tel]', save);
      if (tel.value.replace(/\D/g, '').length < 10) { tel.focus(); toast('Please enter a 10-digit mobile number.'); return; }
      window.LF_leads.capture({ channel: 'reminder', phone: tel.value, pref: 'text', dueEstimate: dueText });
      save.innerHTML = '<p style="margin:0;color:var(--pine-2);font-weight:600">You\'re signed up. We\'ll text ' + escapeHtml(tel.value) + ' a few weeks before you\'re due. Reply STOP to opt out.</p>';
    });
    calc();
  }

  /* ---------- Service area lookup (shared) ---------- */
  var AREAS = {
    Buncombe: { days: 'Mondays, Wednesdays and Fridays', towns: ['asheville', 'fairview', 'weaverville', 'black mountain', 'swannanoa', 'candler', 'leicester', 'arden', 'barnardsville', 'alexander', 'montreat', 'woodfin', 'enka', 'skyland'], zips: ['287', '28701', '28704', '28709', '28711', '28715', '28730', '28748', '28778', '28787', '28803', '28804', '28805', '28806'] },
    Henderson: { days: 'Tuesdays and Thursdays', towns: ['hendersonville', 'fletcher', 'mills river', 'flat rock', 'etowah', 'horse shoe', 'horseshoe', 'mountain home', 'laurel park', 'naples', 'zirconia'], zips: ['28732', '28739', '28742', '28731', '28726', '28729', '28791', '28792'] },
    Haywood: { days: 'Tuesdays and Fridays', towns: ['waynesville', 'canton', 'clyde', 'maggie valley', 'lake junaluska', 'bethel', 'cruso'], zips: ['28785', '28786', '28716', '28721', '28751', '28745'] },
    Madison: { days: 'Thursdays', towns: ['marshall', 'mars hill', 'hot springs', 'walnut'], zips: ['28753', '28754', '28743'] }
  };
  var NEARBY = ['old fort', 'burnsville', 'brevard', 'marion', 'spruce pine', 'sylva', 'tryon', 'saluda', 'pisgah forest', 'rosman'];
  window.LF_AREAS = AREAS;

  function lookupArea(q) {
    q = (q || '').trim().toLowerCase().replace(/,?\s*(nc|north carolina)$/, '');
    if (!q) return null;
    for (var c in AREAS) {
      var a = AREAS[c];
      if (a.towns.some(function (t) { return t === q || (q.length > 3 && t.indexOf(q) === 0); })) return { county: c, days: a.days };
      if (/^\d{5}$/.test(q) && a.zips.some(function (z) { return z === q; })) return { county: c, days: a.days };
    }
    if (/^28[78]\d\d$/.test(q)) return { county: 'Buncombe', days: AREAS.Buncombe.days };
    if (NEARBY.some(function (t) { return q.indexOf(t) === 0 || t.indexOf(q) === 0; })) return { nearby: true };
    return { none: true };
  }
  window.LF_lookupArea = lookupArea;

  var areaForm = $('#areaCheck');
  if (areaForm) areaForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var raw = $('#town').value, r = lookupArea(raw), o = $('#areaOut');
    o.className = 'area-check__out';
    if (!r) { o.textContent = 'Enter a town or ZIP code.'; return; }
    if (r.county) {
      o.classList.add('ok'); o.textContent = 'Yes, that\'s in our area (' + r.county + ' County). Regular service ' + r.days + ', emergencies any day.';
      document.dispatchEvent(new CustomEvent('lf:county', { detail: r.county }));   // the county map on the Service Areas page listens
    }
    else if (r.nearby) { o.classList.add('maybe'); o.textContent = 'That\'s just outside our regular area, but we can often get there. Call (828) 555-0142 to check.'; }
    else { o.classList.add('maybe'); o.textContent = 'That isn\'t in our service area. Call (828) 555-0142 and we\'ll let you know if we can help or recommend another company.'; }
  });

  /* ---------- Next open slots (demo: generated from today) ---------- */
  var slotWrap = $('#slots'), slotField = $('#slotField'), slotNote = $('#slotNote');
  if (slotWrap) {
    var windows = ['8–10am', '10am–noon', '1–3pm'];
    var sides = { 1: 'Asheville side', 2: 'Hendersonville side', 3: 'Asheville side', 4: 'Madison / Henderson', 5: 'Waynesville side' };
    var d = new Date(now), made = 0, k = 0;
    while (made < 6) {
      d.setDate(d.getDate() + 1);
      var dow = d.getDay();
      if (dow === 0 || dow === 6) continue;
      var label = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
      var w = windows[(k++ * 2 + dow) % windows.length];
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'slot'; b.setAttribute('role', 'listitem'); b.setAttribute('aria-pressed', 'false');
      b.dataset.value = label + ', ' + w;
      b.innerHTML = '<b>' + label + '</b>' + w + ' · ' + sides[dow];
      slotWrap.appendChild(b);
      made++;
      if (made % 2 === 0) d.setDate(d.getDate() + 1); // leave gaps so it looks like a real schedule
    }
    slotWrap.addEventListener('click', function (e) {
      var b = e.target.closest('.slot'); if (!b) return;
      var on = b.getAttribute('aria-pressed') !== 'true';
      $$('.slot', slotWrap).forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
      b.setAttribute('aria-pressed', on);
      if (slotField) slotField.value = on ? b.dataset.value : '';
      if (slotNote) { slotNote.hidden = !on; slotNote.textContent = on ? '📅 Requesting: ' + b.dataset.value + '. We\'ll confirm by text.' : ''; }
      if (on && window.innerWidth < 1020 && $('#quoteForm')) $('#quoteForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  /* ---------- Quote form ---------- */
  var q = $('#quoteForm');
  if (q) {
    var need = $('#need'), emerg = $('#emergNote');
    var syncEmerg = function () { if (emerg) emerg.hidden = need.value !== 'emergency'; };
    need.addEventListener('change', syncEmerg);

    // Pre-fill from links like quote.html?need=Drainfield%20problem&notes=…
    var params = new URLSearchParams(location.search);
    if (params.get('need')) {
      var want = params.get('need');
      var opt = $$('option', need).filter(function (o) { return (o.value || o.textContent) === want; })[0];
      if (opt) need.value = opt.value || opt.textContent;
      syncEmerg();
    }
    if (params.get('notes')) q.elements.notes.value = params.get('notes');
    window.LF_fillQuote = function (needValue, notes) {
      var o = $$('option', need).filter(function (x) { return (x.value || x.textContent) === needValue; })[0];
      if (o) need.value = o.value || o.textContent;
      syncEmerg();
      if (notes != null) q.elements.notes.value = notes;
    };

    q.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = [];
      ['name', 'phone', 'address'].forEach(function (n) {
        var el = q.elements[n], v = el.value.trim();
        var ok = n === 'phone' ? v.replace(/\D/g, '').length >= 10 : v.length > 1;
        el.classList.toggle('invalid', !ok);
        if (!ok) bad.push(el);
      });
      if (bad.length) { bad[0].focus(); toast('Please fill in your name, phone number and service address.'); return; }

      var data = Object.fromEntries(new FormData(q).entries());
      data.channel = 'quote form';
      var lead = window.LF_leads.capture(data);   // area filter, duplicate check, qualification, summary

      var first = data.name.trim().split(/\s+/)[0];
      var reply = data.pref === 'call' ? 'give you a call' : data.pref === 'email' ? 'email you' : 'text you';
      var when = (now.getDay() > 0 && now.getDay() < 6 && now.getHours() >= 7 && now.getHours() < 18) ? 'within the hour' : 'first thing in the morning';
      var done = $('#quoteDone');
      done.innerHTML =
        '<p class="eyebrow">Request received</p><h3>Thanks, ' + escapeHtml(first) + '.</h3>' +
        '<p>We\'ll ' + reply + ' ' + when + (data.slot ? ' to confirm <b>' + escapeHtml(data.slot) + '</b>' : '') + '.</p>' +
        (lead.duplicateOf ? '<p>We already have a recent request from you, so we\'ve added this to it. You\'ll only hear from us once.</p>' : '') +
        (lead.area.status === 'out' ? '<p>That address looks like it\'s outside our service area. We\'ll still contact you, and if we can\'t get there we\'ll recommend another company.</p>' : '') +
        (data.need === 'emergency' ? '<p><b>If sewage is backing up right now, please call (828) 555-0142.</b> We answer 24/7.</p>' : '') +
        '<p>Until we get there, try to limit laundry and long showers.</p>' +
        '<button class="btn btn--ghost btn--small" type="button" id="again">Send another request</button>';
      done.hidden = false;
      $('#again').addEventListener('click', function () {
        q.reset(); done.hidden = true; syncEmerg();
        if (slotNote) slotNote.hidden = true;
        $$('.slot').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
      });
    });
  }
})();
