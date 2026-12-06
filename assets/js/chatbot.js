/* "Darlene": Laurel Fork's front-desk chat assistant.
   Runs on local intent matching so the demo works offline. To plug in a real AI model,
   replace `answer()` with a call to your backend; keep the persona text in PERSONA. */
(function () {
  'use strict';
  var PERSONA = 'You are Darlene, front-desk manager at Laurel Fork Septic & Pumping in Fairview, NC (since 1998). ' +
    'Warm, plain-spoken, a little chatty, never pushy. Know services, prices, service areas, and septic basics. ' +
    'Always push real emergencies to the phone: (828) 555-0142.';
  window.LF_PERSONA = PERSONA;

  var esc = window.LF_escape;
  var PHONE = '<a href="tel:+18285550142">(828) 555-0142</a>';
  var launch = document.getElementById('chatLaunch'), panel = document.getElementById('chatPanel');
  var log = document.getElementById('chatLog'), chips = document.getElementById('chatChips');
  var form = document.getElementById('chatForm'), input = document.getElementById('chatInput');
  var started = false, state = null, lead = {}, asked = '';

  var START_CHIPS = ['How often should I pump?', 'What does it cost?', 'Do you come to my town?', 'My drains are backing up', 'Book a pump-out'];

  var INTENTS = [
    { k: /(back(ing|ed)? ?up|overflow|sewage (in|coming)|toilet.*(won'?t|not) flush|alarm|beep|emergenc|flood(ing|ed) (in|the) (house|basement))/,
      r: function () { return ['First, <b>stop using water</b>: no laundry, dishwasher or showers for now.', 'Then call ' + PHONE + '. After hours the call goes to our on-call driver. Most emergency calls get a truck within 3 hours. Our <a href="emergency.html">emergency page</a> has what to do while you wait.']; },
      c: ['What causes a backup?', 'How much is an emergency call?'] },
    { k: /(what causes|why).*(back ?up|clog)/,
      r: function () { return ['Most of the time it\'s just a full tank. Sometimes it\'s a clogged effluent filter, roots in the line, or a drainfield that\'s saturated after heavy rain. Wipes cause a lot of them too, including the "flushable" kind. The driver can tell you which it is once the lid is open.']; } },
    { k: /(emergency|after hours|weekend|night).*(cost|price|charge|fee)|(cost|price|how much).*(emergency|after hours|weekend|night)/,
      r: function () { return ['After-hours and weekend calls add a $150 trip charge on top of the normal pump-out. We give you the total on the phone before the truck leaves.']; } },
    { k: /(how often|how long between|when should|every how many|due)/,
      r: function () { return ['Most homes around here are every 3 to 5 years. A couple in a 1,000-gallon tank can stretch it; a family of five with a garbage disposal is closer to every 2.', 'The <a href="index.html#reminders">pumping calculator on our home page</a> gives a rough estimate for your house. Or if we\'ve pumped your place before, give me the address and I\'ll have someone look up your history.']; },
      c: ['Set up a reminder', 'Book a pump-out'] },
    { k: /(remind|text me|email me|notify)/,
      r: function () { return ['Sure. Every customer gets reminders. We text a few weeks before you\'re due, and you reply with a number to book. If you send your <b>name and mobile number</b>, I\'ll add you.']; },
      s: 'lead' },
    { k: /(cost|price|how much|charge|rate|quote|estimate|\$)/,
      r: function () { return ['Starting prices for a normal, easy-to-reach tank:', '• Pump-out: from <b>$395</b> (up to 1,000 gal)<br>• Real-estate inspection: from <b>$475</b><br>• Riser install: from <b>$310</b> a lid<br>• Line camera &amp; jetting: from <b>$225</b>', 'If the lids are buried deep or the tank is far from where the truck parks, it costs more. The <a href="quote.html">price estimator</a> works that out for your place, and we confirm before we come out.']; },
      c: ['Get an exact quote', 'Do you come to my town?'] },
    { k: /(town|area|come to|serve|service area|county|near|zip|do you go)/,
      r: function () { return ['We cover Buncombe, Henderson, Haywood and Madison counties (<a href="service-areas.html">map and route days</a>). What town are you in? I\'ll check which days we\'re there.']; },
      s: 'town' },
    { k: /(book|schedule|appointment|available|opening|slot|come out)/,
      r: function () { return ['You can pick a day and time yourself on our <a href="booking.html">booking calendar</a>. It only shows days a truck is already in your county. Or tell me your <b>name and best phone number</b> and I\'ll have the office text you some times.']; },
      s: 'lead' },
    { k: /(inspect|selling|buying|real ?estate|closing|realtor|lender)/,
      r: function () { return ['Real estate inspections include a full pump-out, baffle and filter check, a walk of the drainfield, and a written report in the format local lenders accept. The report is usually done within two business days. If your closing date is close, tell us and we\'ll try to move it up.', 'From $475. Want me to set one up?']; },
      c: ['Book a pump-out', 'What does it cost?'] },
    { k: /(drain ?field|leach|soggy|wet (yard|spot|grass)|greener|smell outside|odor)/,
      r: function () { return ['A soggy patch, sewage smell outside, or a stripe of extra-green grass usually means the drainfield is struggling. Sometimes it\'s just an overdue pump-out or a clogged filter; sometimes the field needs work.', 'We diagnose it for free when we pump. If it does need repair, we handle the county permit with Environmental Health.']; } },
    { k: /(helene|hurricane|flood|under ?water|storm)/,
      r: function () { return ['If your system was under water during Helene or any big storm since, it\'s worth a check. Floods push silt into the tank and saturate the field. We pump the tank, check the baffles and outlet, and tell you whether the field just needs time to dry out or needs repair.']; } },
    { k: /(riser|lid|dig|buried)/,
      r: function () { return ['Risers bring your tank lids up to ground level so nobody has to dig next time. From $310 a lid, and they pay for themselves in about two visits. We can install one on the same trip as a pump-out.']; } },
    { k: /(grease|restaurant|brewery|commercial|business)/,
      r: function () { return ['Yes, we run grease trap routes for restaurants and breweries, mostly early mornings before open. We keep the manifests the city asks for. Leave me your name and number and Ray, who handles our commercial accounts, will call you.']; },
      s: 'lead' },
    { k: /(rid-?x|additive|enzyme|bacteria|yeast)/,
      r: function () { return ['We don\'t recommend them. A working tank already has the bacteria it needs. Regular pumping matters a lot more, along with keeping wipes, grease and paint out of the drains.']; } },
    { k: /(flush|wipes|put down|safe to)/,
      r: function () { return ['Only toilet paper and human waste. No wipes (even "flushable"), paper towels, grease, paint, meds, or cat litter. Use the garbage disposal sparingly, since it fills a tank faster.']; } },
    { k: /(be home|need to be there|have to be)/,
      r: function () { return ['No. As long as we can reach the lids and the dogs are inside, you don\'t need to be there. We text photos and the report when we\'re done.']; } },
    { k: /(pay|card|check|financ|invoice)/,
      r: function () { return ['We take cards, checks, and online payment from the invoice link we text you. For bigger drainfield jobs we can split payments. Ask the office about it.']; } },
    { k: /(hour|open|when are you|closed)/,
      r: function () { return ['Office is Mon–Fri 7 to 6 and Saturday 8 to noon. Trucks run emergencies 24/7: ' + PHONE + '.']; } },
    { k: /(review|google)/,
      r: function () { return ['We\'re at 4.9 stars across 612 Google reviews. You can read a bunch of them on our <a href="reviews.html">reviews page</a>. If we\'ve done work for you, a review helps us a lot.']; } },
    { k: /(photo|picture|gallery|pictures of|your work)/,
      r: function () { return ['Our <a href="gallery.html">gallery</a> has photos from pump-outs, tank installs, risers and drainfield jobs around the four counties.']; } },
    { k: /(who are you|are you (a )?(real|bot|human|ai)|robot)/,
      r: function () { return ['I\'m an automated assistant. Darlene, who runs our front desk, set me up with answers to the usual questions. For anything I can\'t answer, I\'ll have a person call you.']; } },
    { k: /^(hi|hey|hello|howdy|good (morning|afternoon|evening))\b/,
      r: function () { return ['Hi! What can I help you with?']; },
      c: START_CHIPS },
    { k: /(thank|thanks|appreciate|great|awesome|perfect)/,
      r: function () { return ['You\'re welcome. Let me know if anything else comes up.']; } }
  ];
  // The "what causes a backup" and "emergency cost" questions must win over the generic backup/emergency rule.
  INTENTS.splice(2, 0, INTENTS.shift());

  function open() {
    panel.hidden = false; launch.hidden = true; launch.setAttribute('aria-expanded', 'true');
    if (!started) {
      started = true;
      botSay(['Hi, this is the Laurel Fork office chat. I\'m an automated assistant, set up by Darlene at our front desk.', 'I can answer questions about pumping, prices and our service area, or have someone from the office call you.'], START_CHIPS);
    }
    setTimeout(function () { input.focus(); }, 50);
  }
  function close() { panel.hidden = true; launch.hidden = false; launch.setAttribute('aria-expanded', 'false'); launch.focus(); }
  launch.addEventListener('click', open);
  document.getElementById('chatClose').addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) close(); });

  function add(html, who) {
    var m = document.createElement('div');
    m.className = 'msg msg--' + who;
    m.innerHTML = html;
    log.appendChild(m);
    log.scrollTop = log.scrollHeight;
    return m;
  }
  function setChips(list) {
    chips.innerHTML = '';
    (list || []).forEach(function (t) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = t;
      b.addEventListener('click', function () { send(t); });
      chips.appendChild(b);
    });
  }
  function botSay(lines, chipList) {
    setChips([]);
    var i = 0;
    (function next() {
      if (i >= lines.length) { setChips(chipList); return; }
      var t = add('•••', 'bot'); t.classList.add('msg--typing');
      var delay = Math.min(1400, 450 + lines[i].length * 9);
      setTimeout(function () { t.classList.remove('msg--typing'); t.innerHTML = lines[i++]; log.scrollTop = log.scrollHeight; next(); }, delay);
    })();
  }

  function answer(text) {
    var t = text.toLowerCase();

    if (state === 'town') {
      state = null;
      lead.town = text;
      var r = window.LF_lookupArea(text);
      if (r && r.county) return { r: ['Yes, that\'s in our area (' + r.county + ' County). We\'re there ' + r.days + ', and for emergencies any day.'], c: ['Book a pump-out', 'What does it cost?'] };
      if (r && r.nearby) return { r: ['That\'s just outside our usual run, but we get out there pretty often. Give us a ring at ' + PHONE + ' and we\'ll see if a truck\'s nearby.'] };
      // not a town we know: if it reads like a question (an alarm, a price…), answer that instead
      var other = INTENTS.some(function (it) { return it.k.test(t); });
      if (!other) return { r: ['That town isn\'t on my list. Call ' + PHONE + ' and the office can tell you if we can get there, or recommend someone who can.'] };
    }

    // a phone number typed at any point is a call-back request
    if (state !== 'lead' && /\d{3}\D{0,3}\d{3}\D{0,2}\d{4}/.test(text)) state = 'lead';

    if (state === 'lead') {
      var phone = ((text.match(/\+?1?[\s.(-]*\d{3}[\s.)-]*\d{3}[\s.-]*\d{4}/) || [])[0] || '').trim();
      var name = text.replace(phone || '', '').replace(/(my name is|i'?m|this is|name:?|phone:?|number:?|,|and)/gi, ' ').trim().split(/\s+/).slice(0, 2).join(' ');
      if (phone) {
        state = null;
        lead = window.LF_leads.capture({ channel: 'Darlene chat', need: 'Call-back from chat', name: name || lead.name || '', phone: phone, pref: 'text', address: lead.town || '', message: asked });
        return { r: ['Thanks' + (name ? ', ' + esc(name.split(' ')[0]) : '') + '. I\'ve sent that to the office. Someone will text ' + esc(phone) + ' shortly (or first thing tomorrow if it\'s after hours).', 'Anything else I can help with in the meantime?'], c: ['How often should I pump?', 'Do I need to be home?'] };
      }
      if (/^(no|nah|not now|never ?mind|skip)/.test(t)) { state = null; return { r: ['That\'s fine. You can call ' + PHONE + ' any time.'] }; }
      if (name && !/\d/.test(text) && text.split(/\s+/).length <= 4) { lead.name = name; return { r: ['Thanks, ' + esc(name.split(' ')[0]) + '. What\'s the best number to reach you?'] }; }
    }

    if (/get an exact quote/.test(t)) return { r: ['Easiest way is our <a href="quote.html">quote page</a>. It takes about two minutes and gives you a price range straight away. Or send me your name and number and I\'ll have someone call with a price.'], s: 'lead' };
    if (/set up a reminder/.test(t)) t = 'remind';

    for (var i = 0; i < INTENTS.length; i++) {
      if (INTENTS[i].k.test(t)) return { r: INTENTS[i].r(), c: INTENTS[i].c, s: INTENTS[i].s };
    }

    // maybe they just typed a town name
    var area = window.LF_lookupArea(text);
    if (area && area.county) lead.town = text.trim();
    if (area && area.county) return { r: ['Yes, we cover ' + esc(text.trim()) + ' (' + area.county + ' County). We\'re there ' + area.days + '.'], c: ['Book a pump-out', 'What does it cost?'] };

    return { r: ['I don\'t have an answer for that one. The <a href="faq.html">FAQ page</a> might, or if you send your <b>name and phone number</b>, someone from the office will get back to you. Or call ' + PHONE + '.'], s: 'lead', c: ['How often should I pump?', 'What does it cost?'] };
  }

  function send(text) {
    text = (text || '').trim();
    if (!text) return;
    add(esc(text), 'me');
    if (state !== 'lead' && !/\d{3}\D{0,3}\d{3}\D{0,2}\d{4}/.test(text)) asked = text; // what they wanted, for the lead summary
    var a = answer(text);
    if (a.s) state = a.s;
    botSay(a.r, a.c);
  }

  form.addEventListener('submit', function (e) { e.preventDefault(); send(input.value); input.value = ''; });
})();
