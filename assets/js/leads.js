/* Laurel Fork Septic: lead pipeline (front-end half of "Lead Generation Automation").
   Every channel on the page (quote form, reminder sign-up, Darlene chat) calls LF_leads.capture()
   so leads arrive in one shape with:
     - essential info (name, phone, address/town, need, channel, source)
     - service-area filtering (county + run days, or nearby / out of area)
     - duplicate detection (same phone or same address in the last 30 days)
     - qualification (hot / warm / cold, with the reasons)
     - a one-paragraph summary the office can read at a glance
   Qualification and the summary are rule-based here so the demo runs offline. In production,
   POST the lead to the backend at the marked hook and let the model write the summary there. */
(function () {
  'use strict';
  var KEY = 'lf_leads';
  var INBOX = 'lf_inbox';      // full leads, read by the owner dashboard's New Inquiries (same browser, demo only)
  var DUP_DAYS = 30;

  function digits(p) { return String(p || '').replace(/\D/g, '').slice(-10); }
  function addrKey(a) {
    return String(a || '').toLowerCase()
      .replace(/\b(road|rd|street|st|drive|dr|lane|ln|avenue|ave|highway|hwy)\b\.?/g, '')
      .replace(/[^a-z0-9]/g, '');
  }
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } }
  function store(list) { try { localStorage.setItem(KEY, JSON.stringify(list.slice(-50))); } catch (e) { /* private mode */ } }

  function area(address) {
    var look = window.LF_lookupArea;
    if (!look || !address) return { status: 'unknown' };
    var parts = String(address).split(',').concat([address]);
    var nearby = false;
    for (var i = 0; i < parts.length; i++) {
      var r = look(parts[i]);
      if (r && r.county) return { status: 'in', county: r.county, days: r.days };
      if (r && r.nearby) nearby = true;
    }
    // last resort: a ZIP anywhere in the string
    var zip = (String(address).match(/\b\d{5}\b/) || [])[0];
    if (zip) { var z = look(zip); if (z && z.county) return { status: 'in', county: z.county, days: z.days }; }
    return { status: nearby ? 'nearby' : 'out' };
  }

  function qualify(l) {
    var score = 0, why = [];
    var need = (l.need || '').toLowerCase(), notes = (l.notes || l.message || '').toLowerCase();
    if (need === 'emergency' || /back(ing|ed)? ?up|overflow|alarm|sewage/.test(notes)) { score += 50; why.push('active backup'); }
    if (/inspection|home sale|closing/.test(need + ' ' + notes)) { score += 30; why.push('real-estate deadline'); }
    if (/drainfield|soggy|smell/.test(need + ' ' + notes)) { score += 15; why.push('possible drainfield work'); }
    if (/grease/.test(need)) { score += 20; why.push('commercial route'); }
    if (/5\+|never/i.test(l.lastPumped || '')) { score += 20; why.push('overdue'); }
    if (l.channel === 'booking calendar') { score += 20; why.push('booked a day online'); }
    if (l.slot) { score += 10; why.push('picked a slot'); }
    if (l.area.status === 'in') score += 30;
    else if (l.area.status === 'nearby') { score += 5; why.push('just outside the usual run'); }
    else if (l.area.status === 'out') { score -= 30; why.push('outside service area: refer out'); }
    if (l.channel === 'reminder') why.push('future pump-out, not urgent');
    var tier = score >= 60 ? 'hot' : score >= 30 ? 'warm' : 'cold';
    return { tier: tier, score: score, reasons: why };
  }

  function summarize(l) {
    var first = (l.name || 'Someone').split(/\s+/)[0];
    var where = l.area.status === 'in' ? (l.address ? l.address + ' (' + l.area.county + ' County, runs ' + l.area.days + ')' : l.area.county + ' County')
      : l.area.status === 'nearby' ? (l.address || 'a town') + ', just past our usual run'
      : l.area.status === 'out' ? (l.address || 'an unknown town') + ', outside our area'
      : 'no address yet';
    var what = l.need === 'emergency' ? 'has sewage backing up' : l.need ? 'wants: ' + l.need.toLowerCase()
      : l.channel === 'reminder' ? 'signed up for a pump-out reminder' : l.message ? 'asked Darlene: "' + l.message + '"' : 'wants a call back';
    var bits = [l.qual.tier.toUpperCase() + '. ' + first + ' ' + what + '. Property: ' + where + '.'];
    if (l.lastPumped && l.lastPumped !== 'Not sure') bits.push('Last pumped: ' + l.lastPumped.toLowerCase() + '.');
    if (l.dueEstimate) bits.push(l.dueEstimate + '.');
    if (l.slot) bits.push('Asked for ' + l.slot + '.');
    if (l.estimate) bits.push('Saw the price estimate: ' + l.estimate + '.');
    if (l.notes) bits.push('Notes: "' + l.notes + '".');
    bits.push('Reach by ' + (l.pref || 'text') + ' at ' + l.phone + '. Came in via ' + l.channel + (l.source ? ', found us through ' + l.source : '') + '.');
    if (l.duplicateOf) bits.push('Possible repeat of a request from ' + new Date(l.duplicateOf.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ' (' + l.duplicateOf.channel + '): merge, don\'t call twice.');
    return bits.join(' ');
  }

  function capture(raw) {
    var l = Object.assign({}, raw);
    l.id = 'L' + Date.now().toString(36);
    l.at = new Date().toISOString();
    l.phoneKey = digits(l.phone);
    l.area = area(l.address);
    if (l.area.status === 'unknown' && l.message) {        // chat: "can you do a riser in Weaverville?"
      var w = l.message.replace(/[^\w\s]/g, ' ').trim().split(/\s+/);
      for (var n = 3; n >= 1 && l.area.status !== 'in'; n--)
        for (var i = 0; i + n <= w.length; i++) {
          var hit = area(w.slice(i, i + n).join(' '));
          if (hit.status === 'in') { l.area = hit; l.address = w.slice(i, i + n).join(' '); break; }
        }
    }

    var cutoff = Date.now() - DUP_DAYS * 864e5, ak = addrKey(l.address);
    var prior = load().filter(function (p) {
      return Date.parse(p.at) > cutoff && ((l.phoneKey && p.phoneKey === l.phoneKey) || (ak.length > 6 && p.addrKey === ak));
    }).pop();
    if (prior) l.duplicateOf = { id: prior.id, at: prior.at, channel: prior.channel };

    l.qual = qualify(l);
    l.summary = summarize(l);

    var list = load();
    list.push({ id: l.id, at: l.at, phoneKey: l.phoneKey, addrKey: ak, channel: l.channel });
    store(list);
    try {
      var inbox = JSON.parse(localStorage.getItem(INBOX)) || [];
      inbox.push(l);
      localStorage.setItem(INBOX, JSON.stringify(inbox.slice(-50)));
    } catch (e) { /* private mode */ }

    // Hook for the lead pipeline: POST `l` to the CRM / owner dashboard "New Inquiries" here.
    // (In this demo the dashboard reads the copy saved under localStorage "lf_inbox" above.)
    console.info('[Laurel Fork] lead · ' + l.qual.tier + (l.duplicateOf ? ' · duplicate' : ''), l);
    return l;
  }

  window.LF_leads = { capture: capture };
})();
