/* Laurel Fork Septic: interactive tools that aren't part of the quote/reminder flow.
   1. "Is this an emergency?" checker   (#triage)
   2. Tank cross-section explorer        (#tank)
   3. Click-to-play YouTube facade       ([data-yt])
   4. Hero background video pause button (.hero__pause)
   5. Job-photo strip loop               (.work__strip)
   Each block works on its own; without JS the page shows the static fallback text. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- 1. Emergency checker ---------- */
  var triage = $('#triage');
  if (triage) {
    var out = $('#triageOut', triage);
    var RESULT = {
      3: { cls: 'now', html: '<b>Call now: <a href="tel:+18285550142">(828) 555-0142</a>.</b> This needs a truck today. Stop using water (no laundry, dishwasher or showers) until we get there. After 6pm the call goes to the driver on call.' },
      2: { cls: 'soon', html: '<b>Book a visit this week.</b> It isn\'t an emergency yet, but these usually get worse, and fast after heavy rain. Go easy on water until we\'ve had a look.', cta: ['Request a visit', 'Slow drains / odor'] },
      1: { cls: 'check', html: '<b>Worth having it checked.</b> Nothing urgent. We can look at it on a regular pump-out, and if your tank hasn\'t been pumped in five years or more, it\'s due anyway.', cta: ['Request a pump-out and check', 'Routine pump-out'] }
    };
    var update = function () {
      var level = $$('input:checked', triage).reduce(function (m, c) { return Math.max(m, +c.dataset.level); }, 0);
      triage.dataset.level = level;
      if (!level) { out.className = 'triage__out'; out.innerHTML = 'Tick whatever you\'re seeing and we\'ll tell you how soon to call.'; return; }
      var r = RESULT[level];
      out.className = 'triage__out triage__out--' + r.cls;
      var href = document.getElementById('quoteForm') ? '#quote' : 'quote.html?need=' + encodeURIComponent(r.cta ? r.cta[1] : '');
      out.innerHTML = r.html + (r.cta ? ' <a class="btn btn--small" href="' + href + '" data-need="' + r.cta[1] + '">' + r.cta[0] + '</a>' : '');
    };
    triage.addEventListener('change', update);
    // "Request a visit" preselects the service in the quote form
    triage.addEventListener('click', function (e) {
      var a = e.target.closest('[data-need]'); if (!a) return;
      var sel = $('#need'); if (sel) { sel.value = a.dataset.need; sel.dispatchEvent(new Event('change')); }
    });
    update();
  }

  /* ---------- 2. Tank explorer ---------- */
  var tank = $('#tank');
  if (tank) {
    tank.classList.add('is-js');                     // CSS: show one note at a time instead of the full list
    var parts = $$('.tank__part', tank), pins = $$('.tank__pin', tank), note = $('#tankNote', tank);
    var show = function (id) {
      parts.forEach(function (p) {
        var on = p.dataset.part === id;
        p.setAttribute('aria-pressed', on);
        if (on) note.innerHTML = '<h4>' + p.querySelector('.tank__name').textContent + '</h4>' + p.parentNode.querySelector('.tank__text').innerHTML;
      });
      pins.forEach(function (g) { g.classList.toggle('on', g.dataset.part === id); });
    };
    parts.forEach(function (p) { p.addEventListener('click', function () { show(p.dataset.part); }); });
    pins.forEach(function (g) {
      g.addEventListener('click', function () { show(g.dataset.part); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(g.dataset.part); } });
    });
    show(parts[0].dataset.part);
  }

  /* ---------- 3. YouTube facade: nothing loads from YouTube until the visitor presses play ----------
     Each facade is a link to the video on youtube.com. Over http(s) a click swaps it for the embedded
     player. A page opened as a file (file://) sends no referrer, and YouTube answers that with
     "Error 153", so there (and without JS, or on ctrl/cmd-click) the link just opens YouTube. */
  var canEmbed = /^https?:$/.test(location.protocol);
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-yt]');
    if (!b || !canEmbed || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + b.dataset.yt + '?autoplay=1&rel=0';
    f.title = b.getAttribute('aria-label').replace(/^Play video: /, '');
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.referrerPolicy = 'strict-origin-when-cross-origin';   // YouTube refuses embeds with no referrer
    f.allowFullscreen = true;
    f.className = 'vid__frame';
    b.replaceWith(f);
    f.focus();
  });

  /* ---------- 4. Hero video: muted loop with a pause button; starts paused for reduced motion ---------- */
  var vid = $('.hero__video'), pauseBtn = $('.hero__pause');
  if (vid && pauseBtn) {
    var setPaused = function (paused) {
      if (paused) vid.pause();
      else { var pr = vid.play(); if (pr && pr.catch) pr.catch(function () {}); }
      pauseBtn.setAttribute('aria-pressed', paused);
      $('.hero__pause-text', pauseBtn).textContent = paused ? 'Play video' : 'Pause video';
    };
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      vid.removeAttribute('autoplay');
      setPaused(true);
    }
    pauseBtn.addEventListener('click', function () { setPaused(!vid.paused); });
  }

  /* ---------- 5. Work strip: repeat each row once so the drift loops without a gap ---------- */
  $$('.work__track').forEach(function (track) {
    Array.prototype.slice.call(track.children).forEach(function (fig) {
      var copy = fig.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      copy.querySelector('img').alt = '';
      track.appendChild(copy);
    });
  });
})();
