/* Laurel Fork Septic: owner dashboard prototype, demo data.
   Everything here is fictional: names, roads, phones (828-555-01xx) and @example.com emails.
   Dates are built relative to the day the page is opened, so "today" always has jobs.
   AI text (inquiry summaries, quote notes) is pre-written and shown with an "AI draft" label:
   nothing here calls a model. dashboard.js copies `DEMO.data` into localStorage["lf_dash_v1"]
   the first time it runs; "Reset demo data" in Settings copies it again. */
(function () {
  'use strict';

  var T0 = new Date(); T0.setHours(0, 0, 0, 0);
  var NOW = new Date();
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dkey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  /* day(-3) → "YYYY-MM-DD" three days ago; at(-3, 9, 15) → ISO time on that day */
  function day(off) { var d = new Date(T0); d.setDate(d.getDate() + off); return dkey(d); }
  function at(off, h, m) { var d = new Date(T0); d.setDate(d.getDate() + off); d.setHours(h || 0, m || 0, 0, 0); return d.toISOString(); }
  function minsAgo(n) { return new Date(NOW.getTime() - n * 60000).toISOString(); }

  var business = {
    name: 'Laurel Fork Septic & Pumping',
    short: 'Laurel Fork',
    town: 'Fairview, NC',
    address: '1180 Cane Creek Rd, Fairview, NC 28730',
    phone: '(828) 555-0142',
    email: 'office@laurelforkseptic.com',
    hours: 'Mon–Fri 7am–5pm · emergencies 24/7',
    user: { name: 'Karen Whitt', role: 'office manager', initials: 'KW' }
  };

  var counties = {
    Buncombe: ['Asheville', 'Fairview', 'Weaverville', 'Black Mountain', 'Swannanoa', 'Candler', 'Leicester', 'Arden', 'Barnardsville'],
    Henderson: ['Hendersonville', 'Fletcher', 'Mills River', 'Flat Rock', 'Etowah'],
    Haywood: ['Waynesville', 'Canton', 'Clyde', 'Maggie Valley'],
    Madison: ['Marshall', 'Mars Hill', 'Hot Springs']
  };
  var townCounty = {};
  Object.keys(counties).forEach(function (c) { counties[c].forEach(function (t) { townCounty[t] = c; }); });

  /* 1 = Monday … 6 = Saturday */
  var routeDays = { Buncombe: [1, 3, 5], Henderson: [2, 4], Haywood: [2, 5], Madison: [4] };

  var trucks = [
    { id: 'T1', name: 'Truck 1', side: 'Asheville side', driver: 'Ray', driverFull: 'Ray Ledford', counties: ['Buncombe', 'Madison'] },
    { id: 'T2', name: 'Truck 2', side: 'Hendersonville side', driver: 'Dustin', driverFull: 'Dustin Moss', counties: ['Henderson'] },
    { id: 'T3', name: 'Truck 3', side: 'Waynesville side', driver: 'Luis', driverFull: 'Luis Ortega', counties: ['Haywood'] }
  ];

  var prices = [
    { code: 'pump', name: 'Pump-out, up to 1,000 gal', price: 395 },
    { code: 'extra500', name: 'Each extra 500 gal', price: 95 },
    { code: 'dig', name: 'Dig to lids (per lid)', price: 45 },
    { code: 'hose', name: 'Hose run over 150 ft', price: 60 },
    { code: 'riser', name: 'Riser to grade (per lid)', price: 310 },
    { code: 'inspect', name: 'Real-estate inspection', price: 475 },
    { code: 'camera', name: 'Line camera + jetting', price: 225 },
    { code: 'afterhours', name: 'After-hours trip charge', price: 150 },
    { code: 'grease', name: 'Grease trap, route price (per visit)', price: 185 }
  ];

  /* name, street, town, tank gal, household, interval yrs, due (days from today; negative = overdue), extra */
  var C = [
    ['Tom Ashby', '48 Cane Creek Rd', 'Fairview', 1000, 4, 3.5, -48],
    ['Harold Ponder', '310 Old Fort Rd', 'Fairview', 1000, 2, 4, 22, { optOut: true }],
    ['Jenna Sluder', '17 Reems Creek Rd', 'Weaverville', 1000, 3, 3, 35, { bounced: true }],
    ['Brenda Ramsey', '9 River Bend Rd', 'Swannanoa', 1000, 3, 3, 400],
    ['Kayla Teague', '214 Sardis Rd', 'Candler', 1000, 5, 2.5, -210],
    ['Dale Shook', '55 Newfound Rd', 'Leicester', 1250, 4, 3, 1025],
    ['Ruth Gragg', '88 Dula Springs Rd', 'Weaverville', 750, 1, 5, 14],
    ['Carl Metcalf', '402 Dillingham Rd', 'Barnardsville', 1000, 2, 4, 51],
    ['Annie Hensley', '26 Lytle Cove Rd', 'Swannanoa', 1000, 4, 3, -12],
    ['Phil Ammons', '140 Old Haw Creek Rd', 'Asheville', 1000, 3, 3, 700],
    ['Martha Cagle', '33 Avery Creek Rd', 'Arden', 1000, 4, 3, 44],
    ['Steve Brigman', '19 Big Sandy Mush Rd', 'Leicester', 1500, 6, 2, 5],
    ['Linda Chandler', '1203 Charlotte Hwy', 'Fairview', 1000, 2, 4, 1420],
    ['Rick Davidson', '72 Padgettown Rd', 'Black Mountain', 1000, 3, 3, 1060],
    ['Cane Creek Smokehouse', '2101 Charlotte Hwy', 'Fairview', 1500, 0, 0.08, 7, { commercial: true, contact: 'Lyle Barnett, kitchen manager' }],
    ['Joyce Plemmons', '15 Ox Creek Rd', 'Weaverville', 1000, 2, 4, 1459],
    ['Ron Banks', '240 Jupiter Rd', 'Weaverville', 1000, 3, 3, 800],
    ['Gail Hyder', '51 Pole Creek Rd', 'Candler', 1000, 4, 3, 28],
    ['Larry Moody', '125 Pisgah View Rd', 'Candler', 1000, 5, 2.5, 908],
    ['Mark Owenby', '18 Probart St', 'Brevard', 1000, 3, 3, 0, { outside: true, county: 'Transylvania' }],
    ['Melissa Garren', '36 Ollie Weaver Rd', 'Weaverville', 1000, 3, 3, 0, { realtor: true, contact: 'Blue Gap Realty · listing agent for Bob & Faye Lance' }],
    ['Nancy Edwards', '410 Riceville Rd', 'Asheville', 1000, 2, 4, 18],
    ['Sam Frady', '23 Bee Tree Rd', 'Swannanoa', 1000, 4, 3, 1093],
    ['Ellen Holcombe', '96 Merrills Cove Rd', 'Asheville', 1000, 3, 3, 1083],
    ['Gary Fender', '1440 Haywood Rd', 'Hendersonville', 1000, 4, 3, -30],
    ['Patty Roberson', '63 Howard Gap Rd', 'Fletcher', 1000, 3, 3, 300],
    ['Sue Lunsford', '210 Boylston Hwy', 'Mills River', 1000, 3, 3, 120],
    ['Doug Nanney', '18 Little River Rd', 'Flat Rock', 1250, 5, 3, 9],
    ['Carol Orr', '744 Kanuga Rd', 'Hendersonville', 1000, 2, 4, 40],
    ['Ben Parris', '27 Etowah School Rd', 'Etowah', 1000, 3, 3, 57],
    ['Vicki Queen', '155 Jackson Rd', 'Fletcher', 1000, 4, 3, 1092],
    ['Jerry Rhymer', '80 Crab Creek Rd', 'Hendersonville', 1500, 6, 2, 720],
    ['Tina Shuford', '12 Greenville Hwy', 'Flat Rock', 1000, 2, 4, 1459],
    ['Wayne Jamison', '5 Banner Farm Rd', 'Mills River', 1000, 3, 3, 1094],
    ['Hank Underwood', '301 N Rugby Rd', 'Hendersonville', 1000, 3, 3, 250],
    ['Jim Hyatt', '140 Jonathan Creek Rd', 'Maggie Valley', 1000, 2, 4, 100],
    ['Lori Haney', '52 Pisgah Dr', 'Canton', 1000, 3, 3, 58],
    ['Frank Trantham', '9 Crabtree Rd', 'Clyde', 1000, 4, 3, -5],
    ['Debbie Vance', '400 Dellwood Rd', 'Waynesville', 1000, 2, 4, 31],
    ['Earl Waldrop', '77 Hyder Mountain Rd', 'Clyde', 1250, 5, 3, 1095],
    ['Rita Youngblood', '16 Raccoon Rd', 'Waynesville', 1000, 3, 3, 1095],
    ['Junior Reeves', '210 Fines Creek Rd', 'Clyde', 1000, 2, 4, -25],
    ['Pam Stamey', '18 Pennsylvania Ave', 'Canton', 1000, 3, 3, 700],
    ['Will Penland', '88 Walnut Creek Rd', 'Marshall', 1000, 2, 4, 300],
    ['Betty Worley', '120 Laurel Valley Rd', 'Mars Hill', 1000, 3, 3, 16],
    ['Clyde Wells', '9 Bridge St', 'Hot Springs', 1000, 2, 4, 900],
    ['Ginny Rice', '45 Forks of Ivy Rd', 'Mars Hill', 1000, 4, 3, 1089],
    ['Hollis King', '310 Big Pine Rd', 'Marshall', 1000, 3, 3, -20],
    ['Teresa Lance', '22 Dogwood Rd', 'Candler', 1000, 3, 3, 1091],
    ['Kevin Messer', '68 Flat Creek Church Rd', 'Weaverville', 1000, 4, 3, 1094],
    ['Ashley Carver', '14 Old Lakey Gap Rd', 'Black Mountain', 1000, 3, 3, 1092],
    ['Trent Ziegler', '300 Bradley Branch Rd', 'Arden', 1000, 2, 4, 1080],
    ['Arlene Medford', '31 Jones Cove Rd', 'Clyde', 1000, 2, 4, 1458],
    ['Roy Sutton', '112 Hemphill Rd', 'Waynesville', 1250, 5, 3, 1091],
    ['Lynn Cantrell', '402 Butler Bridge Rd', 'Fletcher', 1000, 3, 3, 640],
    ['Lewis Corn', '205 Sugarloaf Rd', 'Hendersonville', 1250, 5, 3, 12],
    ['Opal Burnette', '61 Thickety Rd', 'Canton', 1000, 2, 4, 830],
    ['Roger Ensley', '72 Cove Creek Rd', 'Waynesville', 1000, 2, 4, 45],
    ['Dwight Fortune', '64 Turkey Creek Rd', 'Leicester', 1000, 4, 3, -33],
    ['Mitch Gentry', '11 Ivy Hill Rd', 'Mars Hill', 750, 2, 5, -15]
  ];

  var customers = C.map(function (r, i) {
    var x = r[7] || {}, n = 101 + i; if (n >= 142) n++;                 // 0142 is the office line
    var first = r[0].split(' ')[0].toLowerCase(), last = r[0].split(' ').slice(-1)[0].toLowerCase();
    var due = new Date(T0); due.setDate(due.getDate() + r[6]);
    var last_ = new Date(due); last_.setDate(last_.getDate() - Math.round(r[5] * 365.25));
    return {
      id: 'C' + (100 + i),
      name: r[0], street: r[1], town: r[2],
      county: x.county || townCounty[r[2]] || '',
      phone: '828-555-0' + n,
      email: x.commercial ? 'kitchen@smokehouse.example.com' : first + '.' + last + '@example.com',
      tank: r[3], household: r[4], interval: r[5],
      lastPumped: x.outside || x.realtor ? null : dkey(last_),
      due: x.outside || x.realtor || x.commercial ? null : dkey(due),
      optOut: !!x.optOut, bounced: !!x.bounced, commercial: !!x.commercial, realtor: !!x.realtor,
      outside: !!x.outside, contact: x.contact || '', reminded: null
    };
  });
  function cid(name) { for (var i = 0; i < customers.length; i++) if (customers[i].name === name) return customers[i].id; throw new Error('no customer ' + name); }
  function addr(name) { var c = customers.filter(function (x) { return x.name === name; })[0]; return c.street + ', ' + c.town; }
  function phone(name) { return customers.filter(function (x) { return x.name === name; })[0].phone; }
  var DAYS_TXT = { Buncombe: 'Mondays, Wednesdays and Fridays', Henderson: 'Tuesdays and Thursdays', Haywood: 'Tuesdays and Fridays', Madison: 'Thursdays' };
  function inArea(county) { return { status: 'in', county: county, days: DAYS_TXT[county] }; }

  /* ---------- New Inquiries (same field names as assets/js/leads.js) ---------- */
  var inquiries = [
    { id: 'I301', at: minsAgo(14), channel: 'quote form', name: 'Kayla Teague', phone: phone('Kayla Teague'), email: 'kayla.teague@example.com',
      address: addr('Kayla Teague'), need: 'Routine pump-out', lastPumped: '5+ years ago', notes: 'Five of us in the house now. Toilets slow to flush the last week or so.',
      slot: '', pref: 'text', source: 'Google', area: inArea('Buncombe'),
      qual: { tier: 'hot', score: 70, reasons: ['overdue (5+ years)', 'slow drains', 'in area, Candler'] },
      summary: 'Kayla has a 5-person household on Sardis Rd in Candler and hasn\'t pumped in 5+ years; slow flushing for about a week. Likely full tank, not yet a backup. Book the next Buncombe run (Mon/Wed/Fri) and quote a standard pump-out, plus digging if lids aren\'t exposed. She also asked Darlene the price two days ago, so merge that chat.',
      duplicateOf: { id: 'I302', at: at(-2, 20, 41), channel: 'Darlene chat' }, customerId: cid('Kayla Teague'), status: 'new' },
    { id: 'I302', at: at(-2, 20, 41), channel: 'Darlene chat', name: 'Kayla T.', phone: phone('Kayla Teague'), email: '',
      address: 'Candler', need: '', lastPumped: '', notes: '', message: 'how much to pump a septic tank in candler? its been a while',
      pref: 'text', source: '', area: inArea('Buncombe'),
      qual: { tier: 'warm', score: 40, reasons: ['price question', 'in area, Candler'] },
      summary: 'Evening chat asking the price of a pump-out in Candler. Darlene gave the $395 starting price and asked for a number. Same phone as Kayla Teague\'s quote form today: this is the same person.',
      customerId: cid('Kayla Teague'), status: 'new' },
    { id: 'I303', at: minsAgo(52), channel: 'phone call', name: 'Melissa Garren', phone: phone('Melissa Garren'), email: 'melissa.garren@example.com',
      address: addr('Melissa Garren'), need: 'Inspection for a home sale', lastPumped: 'Not sure', notes: 'Listing agent. Lender wants the septic letter 3 days before closing. Sellers (Bob & Faye Lance) are out of state; lockbox on the shed.', deadline: day(6),
      pref: 'call', source: 'Realtor', area: inArea('Buncombe'),
      qual: { tier: 'hot', score: 90, reasons: ['real-estate deadline: closing in 6 days', 'repeat realtor (4 jobs this year)', 'in area, Weaverville'] },
      summary: 'Realtor Melissa Garren needs a real-estate inspection at 36 Ollie Weaver Rd, Weaverville, before a closing in 6 days (lender wants the letter 3 days ahead). Sellers are away; access by lockbox. Quote the $475 inspection, which includes the pump-out, and offer this Wednesday or Friday so the report is out in time.',
      customerId: cid('Melissa Garren'), status: 'new' },
    { id: 'I304', at: minsAgo(95), channel: 'quote form', name: 'Mark Owenby', phone: phone('Mark Owenby'), email: 'mark.owenby@example.com',
      address: addr('Mark Owenby'), need: 'Routine pump-out', lastPumped: '2–4 years ago', notes: '', pref: 'email', source: 'Google',
      area: { status: 'out' },
      qual: { tier: 'cold', score: 10, reasons: ['outside service area: refer out (Brevard, Transylvania Co.)'] },
      summary: 'Routine pump-out in Brevard (Transylvania County), which is outside our four counties. Not urgent. Reply with a referral to a Transylvania County pumper and thank him for asking.',
      customerId: cid('Mark Owenby'), status: 'new' },
    { id: 'I305', at: minsAgo(180), channel: 'Facebook', name: 'Brenda Ramsey', phone: phone('Brenda Ramsey'), email: 'brenda.ramsey@example.com',
      address: addr('Brenda Ramsey'), need: 'Drainfield problem', lastPumped: 'Within 2 years', notes: 'Our yard by the river was under water in the Helene flood. Septic seems OK but the grass over the field stays soggy. Can someone check it?',
      pref: 'text', source: 'Facebook / Nextdoor', area: inArea('Buncombe'),
      qual: { tier: 'warm', score: 45, reasons: ['post-Helene flood check', 'possible drainfield work', 'pumped within 2 years'] },
      summary: 'Brenda\'s property on River Bend Rd in Swannanoa flooded during Helene; the drainfield area still stays soggy. Not an emergency. Suggest a post-flood check: pump-out plus line camera to see if silt got into the tank and lines. Mention that the county health department may need to look if the field is damaged.',
      customerId: cid('Brenda Ramsey'), status: 'new' },
    { id: 'I306', at: minsAgo(240), channel: 'phone call', name: 'Cane Creek Smokehouse', phone: phone('Cane Creek Smokehouse'), email: 'kitchen@smokehouse.example.com',
      address: addr('Cane Creek Smokehouse'), need: 'Grease trap (business)', lastPumped: 'Within 2 years', notes: 'Lyle (kitchen manager) wants to go from monthly to every 2 weeks over the holidays: catering orders doubled.',
      pref: 'call', source: 'Past customer', area: inArea('Buncombe'),
      qual: { tier: 'hot', score: 75, reasons: ['commercial route', 'existing account', 'adds 3 visits this season'] },
      summary: 'Existing grease trap account on Charlotte Hwy. Wants to go from monthly to every two weeks through the holidays (catering is up). Quote the route price per visit and add the extra visits to Truck 1\'s Wednesday runs.',
      customerId: cid('Cane Creek Smokehouse'), status: 'new' },
    { id: 'I307', at: at(-1, 16, 20), channel: 'booking calendar', name: 'Gary Fender', phone: phone('Gary Fender'), email: 'gary.fender@example.com',
      address: addr('Gary Fender'), need: 'Routine pump-out', lastPumped: '2–4 years ago', notes: 'Gate code 4410.', slot: 'Tue, 8–10am',
      pref: 'text', source: 'Saw our truck', area: inArea('Henderson'),
      qual: { tier: 'hot', score: 65, reasons: ['picked a slot', 'due about a month ago', 'in area, Hendersonville'] },
      summary: 'Gary booked a Tuesday 8–10am pump-out online for his Haywood Rd home in Hendersonville. Tank is 1,000 gal and was due about a month ago. Confirm the slot by text; gate code is in the notes.',
      customerId: cid('Gary Fender'), status: 'new' },
    { id: 'I308', at: at(-1, 9, 5), channel: 'reminder', name: 'Lori Haney', phone: phone('Lori Haney'), email: 'lori.haney@example.com',
      address: addr('Lori Haney'), need: '', lastPumped: '2–4 years ago', notes: '', pref: 'text', source: 'Google', area: inArea('Haywood'),
      qual: { tier: 'cold', score: 25, reasons: ['future pump-out, not urgent', 'due in about 2 months'] },
      summary: 'Signed up on the website for a pump-out reminder. Estimated due in about two months. No action needed now; she\'ll get the automatic reminder 30 days before.',
      customerId: cid('Lori Haney'), status: 'new' },
    { id: 'I309', at: at(-1, 21, 47), channel: 'Darlene chat', name: 'Will Penland', phone: phone('Will Penland'), email: '',
      address: addr('Will Penland'), need: 'Riser or lid install', lastPumped: '', notes: '', message: 'can you put risers on so I dont have to dig every time? marshall',
      pref: 'text', source: '', area: inArea('Madison'),
      qual: { tier: 'warm', score: 45, reasons: ['riser install (higher value)', 'in area, Marshall'] },
      summary: 'Will in Marshall wants risers so the lids don\'t need digging each time. Two lids is typical: about $620 for risers plus a pump-out while the lids are open. Madison runs Thursdays.',
      customerId: cid('Will Penland'), status: 'new' },
    { id: 'I310', at: at(-2, 11, 30), channel: 'quote form', name: 'Sue Lunsford', phone: phone('Sue Lunsford'), email: 'sue.lunsford@example.com',
      address: addr('Sue Lunsford'), need: 'Slow drains / odor', lastPumped: '2–4 years ago', notes: 'Smell near the back patio, mostly in the evening.',
      pref: 'email', source: 'Friend or neighbor', area: inArea('Henderson'),
      qual: { tier: 'warm', score: 45, reasons: ['odor complaint', 'possible drainfield work', 'in area, Mills River'] },
      summary: 'Evening odor near the back patio in Mills River. Probably a vent or a full tank, possibly the field. Quote a pump-out with a line camera so the crew can check the outlet and lines in one visit.',
      customerId: cid('Sue Lunsford'), status: 'new' }
  ];

  /* ---------- Quotes ---------- */
  function Q(id, name, status, created, items, ai, extra) {
    var q = { id: id, customerId: cid(name), status: status, created: created, items: items, ai: ai, sent: [], accepted: null, scheduled: null };
    Object.keys(extra || {}).forEach(function (k) { q[k] = extra[k]; });
    return q;
  }
  var quotes = [
    Q('Q2041', 'Martha Cagle', 'pending', at(-9, 10, 12), [{ code: 'pump', qty: 1 }, { code: 'riser', qty: 2 }],
      'Two lids sit about 18 in. down, so risers on both save $90 of digging on every future visit. Pump-out is standard for a 1,000 gal tank.',
      { sent: [{ at: at(-9, 10, 20), by: 'text + email' }, { at: at(-3, 9, 0), by: 'text' }] }),
    Q('Q2042', 'Ben Parris', 'pending', at(-2, 14, 5), [{ code: 'pump', qty: 1 }, { code: 'dig', qty: 2 }],
      'Two-compartment tank, lids not exposed. Price assumes two lids at normal depth; Dustin can confirm on site.',
      { sent: [{ at: at(-2, 14, 9), by: 'text + email' }] }),
    Q('Q2043', 'Jenna Sluder', 'pending', at(-5, 9, 40), [{ code: 'pump', qty: 1 }, { code: 'hose', qty: 1 }],
      'House sits about 220 ft up the drive from where the truck can park, so add the long-hose charge.',
      { sent: [{ at: at(-5, 9, 44), by: 'email', bounced: true }] }),
    Q('Q2044', 'Harold Ponder', 'pending', at(-12, 15, 30), [{ code: 'pump', qty: 1 }, { code: 'camera', qty: 1 }],
      'Roots in the outlet line last time (2022). Camera and jetting while the tank is open costs less than a second trip.',
      { sent: [{ at: at(-12, 15, 31), by: 'email' }] }),
    Q('Q2045', 'Debbie Vance', 'pending', at(0, 8, 20), [{ code: 'camera', qty: 1 }],
      'Kitchen line backs up after big meals; tank was pumped on schedule. Line camera + jetting should clear it without a pump-out.',
      {}),
    Q('Q2046', 'Hollis King', 'pending', at(-6, 11, 0), [{ code: 'pump', qty: 1 }, { code: 'dig', qty: 1 }],
      'Single-lid concrete tank, overdue by about three weeks. Standard pump-out plus digging to one lid.',
      { sent: [{ at: at(-6, 11, 3), by: 'text + email' }] }),
    Q('Q2031', 'Nancy Edwards', 'approved', at(-6, 9, 0), [{ code: 'pump', qty: 1 }], 'Standard 1,000 gal pump-out, lids already have risers.',
      { sent: [{ at: at(-6, 9, 2), by: 'text' }], accepted: at(-1, 17, 10) }),
    Q('Q2032', 'Carol Orr', 'approved', at(-8, 13, 0), [{ code: 'pump', qty: 1 }, { code: 'riser', qty: 1 }], 'One riser on the inlet side; outlet already has one.',
      { sent: [{ at: at(-8, 13, 5), by: 'text + email' }], accepted: at(-2, 8, 45) }),
    Q('Q2033', 'Frank Trantham', 'approved', at(-4, 10, 0), [{ code: 'pump', qty: 1 }, { code: 'dig', qty: 2 }], 'Overdue a few days; two lids to dig.',
      { sent: [{ at: at(-4, 10, 1), by: 'text' }], accepted: minsAgo(70) }),
    Q('Q2034', 'Betty Worley', 'approved', at(-7, 16, 0), [{ code: 'pump', qty: 1 }], 'Standard pump-out; Madison runs Thursdays.',
      { sent: [{ at: at(-7, 16, 4), by: 'text' }], accepted: at(-3, 12, 30) })
  ];

  /* ---------- Jobs ---------- */
  var jobs = [];
  var jn = 5100;
  function J(off, truck, win, name, service, items, extra) {
    var j = { id: 'J' + (jn++), customerId: cid(name), date: day(off), truck: truck, window: win, service: service, items: items,
      status: off < 0 ? 'done' : 'scheduled', notes: '', gallons: null, compartments: null, baffle: null, filter: null,
      photos: [], report: off < 0 ? 'not sent' : null, invoiceId: null, texted: false, timeline: [] };
    Object.keys(extra || {}).forEach(function (k) { j[k] = extra[k]; });
    jobs.push(j); return j;
  }
  var PUMP = [{ code: 'pump', qty: 1 }];
  // today: three per truck
  /* Routine pump-outs only go out on the county's route day; on other days the same stop is non-route work. */
  function onRoute(county, off) { var d = new Date(T0); d.setDate(d.getDate() + (off || 0)); return routeDays[county].indexOf(d.getDay()) > -1; }
  function cty(name) { return customers.filter(function (x) { return x.name === name; })[0].county; }
  function Jt(truck, win, name, pump, alt, extra) { var x = onRoute(cty(name), 0) ? pump : alt; return J(0, truck, win, name, x[0], x[1], extra); }
  var X500 = { code: 'extra500', qty: 1 };
  J(0, 'T1', '7–9am', 'Cane Creek Smokehouse', 'Grease trap', [{ code: 'grease', qty: 1 }], { status: 'done', gallons: 310, compartments: 2, baffle: 'Good', filter: 'None', photos: ['truck-hoses.jpg'], report: 'not sent', notes: 'Trap was 40% grease cap. Told Lyle about the holiday schedule.' });
  Jt('T1', '10am–noon', 'Phil Ammons', ['Pump-out', PUMP], ['Real-estate inspection', [{ code: 'inspect', qty: 1 }]], { status: 'onsite', texted: true });
  Jt('T1', '1–3pm', 'Steve Brigman', ['Pump-out', [{ code: 'pump', qty: 1 }, X500]], ['Riser install + pump-out', [{ code: 'pump', qty: 1 }, X500, { code: 'riser', qty: 2 }]], { notes: 'Dog in the back yard: call from the gate.' });
  Jt('T2', '8–10am', 'Jerry Rhymer', ['Pump-out', [{ code: 'pump', qty: 1 }, X500]], ['Real-estate inspection', [{ code: 'inspect', qty: 1 }, X500]], { status: 'done', gallons: 1420, compartments: 2, baffle: 'Good', filter: 'Cleaned', photos: ['pump-out.jpg', 'tank-outlet.jpg'], report: 'not sent', texted: true });
  J(0, 'T2', '10am–noon', 'Hank Underwood', 'Line camera + jetting', [{ code: 'camera', qty: 1 }], { status: 'enroute', texted: true });
  Jt('T2', '1–3pm', 'Doug Nanney', ['Pump-out', [{ code: 'pump', qty: 1 }, X500]], ['Riser install + pump-out', [{ code: 'pump', qty: 1 }, X500, { code: 'riser', qty: 1 }]]);
  Jt('T3', '8–10am', 'Earl Waldrop', ['Pump-out', [{ code: 'pump', qty: 1 }, X500]], ['Riser install + pump-out', [{ code: 'pump', qty: 1 }, X500, { code: 'riser', qty: 1 }]], { status: 'onsite', texted: true });
  Jt('T3', '10am–noon', 'Rita Youngblood', ['Pump-out', PUMP], ['Line camera + jetting', [{ code: 'camera', qty: 1 }]]);
  J(0, 'T3', '1–3pm', 'Pam Stamey', 'Riser install', [{ code: 'riser', qty: 2 }], { notes: 'Bring two 24 in. risers and adhesive.' });

  // this week, done
  var I = [];  // invoices
  var inv = 7101;
  function INV(name, ageDays, amount, extra) {
    var x = { id: 'INV-' + (inv++), customerId: cid(name), issued: day(-ageDays), amount: amount, status: 'unpaid', jobId: null, reminders: [], notes: [] };
    Object.keys(extra || {}).forEach(function (k) { x[k] = extra[k]; });
    I.push(x); return x;
  }
  function prevRoute(county, k) { var d = new Date(T0), n = 0; for (var i = 1; i < 15; i++) { d.setDate(d.getDate() - 1); if (routeDays[county].indexOf(d.getDay()) > -1 && ++n === k) return -i; } return -k; }
  function done(off, truck, win, name, service, items, gal, comp, baffle, filter, photos, report, invoice, notes) {
    var j = J(off, truck, win, name, service, items, { gallons: gal, compartments: comp, baffle: baffle, filter: filter, photos: photos, report: report, notes: notes || '', texted: true });
    if (invoice) { var amt = items.reduce(function (s, it) { return s + prices.filter(function (p) { return p.code === it.code; })[0].price * it.qty; }, 0); j.invoiceId = INV(name, -off, amt, { jobId: j.id }).id; }
    return j;
  }
  done(prevRoute('Buncombe', 1), 'T1', '8–10am', 'Kevin Messer', 'Pump-out', PUMP, 940, 2, 'Good', 'Cleaned', ['pump-out.jpg', 'lids-lawn.jpg'], 'sent', false);
  done(prevRoute('Henderson', 1), 'T2', '10am–noon', 'Wayne Jamison', 'Pump-out', PUMP, 1010, 2, 'Outlet baffle worn', 'None', ['tank-outlet.jpg'], 'not sent', false, 'Outlet baffle is cracked. Quote a replacement next visit.');
  done(prevRoute('Buncombe', 2), 'T1', '10am–noon', 'Sam Frady', 'Post-Helene flood check', [{ code: 'pump', qty: 1 }, { code: 'camera', qty: 1 }], 1060, 2, 'Inlet baffle replaced', 'Cleaned', ['tank-outlet.jpg', 'risers.jpg'], 'sent', true, 'Tank was under water in the Helene flood. Silt in the first compartment; lines clear on camera. Inlet baffle replaced.');
  done(prevRoute('Haywood', 1), 'T3', '1–3pm', 'Arlene Medford', 'Pump-out', PUMP, 990, 2, 'Good', 'Cleaned', ['truck-hoses.jpg', 'pump-out.jpg'], 'sent', false);
  done(prevRoute('Buncombe', 3), 'T1', '8–10am', 'Ashley Carver', 'Riser install + pump-out', [{ code: 'pump', qty: 1 }, { code: 'riser', qty: 2 }], 1000, 2, 'Good', 'None', ['risers.jpg', 'lids-lawn.jpg'], 'sent', true);
  done(prevRoute('Henderson', 2), 'T2', '1–3pm', 'Vicki Queen', 'Pump-out', PUMP, 1040, 2, 'Good', 'None', ['pump-out.jpg'], 'not sent', false);
  done(prevRoute('Buncombe', 1), 'T1', '1–3pm', 'Teresa Lance', 'Pump-out', PUMP, 870, 1, 'Good', 'None', ['lids-lawn.jpg'], 'sent', true);
  done(prevRoute('Haywood', 2), 'T3', '8–10am', 'Roy Sutton', 'Pump-out', [{ code: 'pump', qty: 1 }, { code: 'extra500', qty: 1 }], 1180, 2, 'Outlet baffle worn', 'Cleaned', ['tank-outlet.jpg', 'truck-hoses.jpg'], 'sent', true);
  done(prevRoute('Buncombe', 2), 'T1', '1–3pm', 'Larry Moody', 'Pump-out', PUMP, 1010, 2, 'Good', 'Cleaned', ['pump-out.jpg'], 'sent', true);
  done(prevRoute('Madison', 1), 'T1', '10am–noon', 'Ginny Rice', 'Pump-out', [{ code: 'pump', qty: 1 }, { code: 'dig', qty: 1 }], 960, 1, 'Good', 'None', ['lids-lawn.jpg', 'tank-outlet.jpg'], 'sent', true);

  // older unpaid invoices
  INV('Dale Shook', 70, 535, { reminders: [at(-40, 9, 0), at(-20, 9, 0)], notes: [{ at: at(-20, 9, 5), text: 'Said he\'d mail a check after the 1st.' }] });
  INV('Linda Chandler', 44, 395, { reminders: [at(-14, 9, 0)] });
  INV('Rick Davidson', 33, 440, { reminders: [at(-3, 9, 0)] });
  INV('Cane Creek Smokehouse', 27, 185);
  INV('Hank Underwood', 19, 225);
  INV('Ellen Holcombe', 12, 705);
  INV('Phil Ammons', 8, 120, { what: 'Lid replacement (parts)' });

  // upcoming, on route days
  function nextRoute(county, from, skip) {
    var d = new Date(T0); d.setDate(d.getDate() + from); var k = 0;
    for (var i = 0; i < 21; i++) { var dow = d.getDay(); if (routeDays[county].indexOf(dow) > -1) { if (k++ === (skip || 0)) return Math.round((d - T0) / 864e5); } d.setDate(d.getDate() + 1); }
    return from;
  }
  J(nextRoute('Buncombe', 1), 'T1', '8–10am', 'Gail Hyder', 'Pump-out', PUMP);
  J(nextRoute('Buncombe', 1), 'T1', '10am–noon', 'Ruth Gragg', 'Pump-out', PUMP, { notes: '750 gal tank. Lives alone; she\'ll leave the gate open.' });
  J(nextRoute('Buncombe', 1, 1), 'T1', '1–3pm', 'Rick Davidson', 'Line camera + jetting', [{ code: 'camera', qty: 1 }]);
  J(nextRoute('Buncombe', 1, 1), 'T1', '8–10am', 'Trent Ziegler', 'Pump-out', PUMP);
  J(nextRoute('Madison', 1), 'T1', '8–10am', 'Clyde Wells', 'Pump-out', PUMP);
  J(nextRoute('Henderson', 1), 'T2', '8–10am', 'Lynn Cantrell', 'Pump-out', PUMP);
  J(nextRoute('Henderson', 1, 1), 'T2', '1–3pm', 'Tina Shuford', 'Riser install', [{ code: 'riser', qty: 1 }]);
  J(nextRoute('Haywood', 1), 'T3', '8–10am', 'Opal Burnette', 'Pump-out', PUMP);
  J(nextRoute('Haywood', 1, 1), 'T3', '1–3pm', 'Junior Reeves', 'Pump-out', PUMP);
  J(nextRoute('Buncombe', 1, 2), 'T1', '7–9am', 'Cane Creek Smokehouse', 'Grease trap', [{ code: 'grease', qty: 1 }]);

  I.sort(function (a, b) { return a.issued < b.issued ? -1 : a.issued > b.issued ? 1 : 0; });
  I.forEach(function (x, k) { var old = x.id; x.id = 'INV-' + (7101 + k); jobs.forEach(function (j) { if (j.invoiceId === old) j.invoiceId = '#' + x.id; }); });
  jobs.forEach(function (j) { if (j.invoiceId) j.invoiceId = j.invoiceId.slice(1); });

  /* ---------- Emergency Requests ---------- */
  var emergencies = [
    { id: 'E81', at: minsAgo(38), customerId: cid('Jim Hyatt'), channel: 'phone call', symptoms: ['Sewage in the basement shower', 'Gurgling toilets', 'Tank alarm going off'],
      notes: 'Wife is home. Driveway is steep: park at the mailbox.', status: 'waiting', truck: null, eta: null, texted: false },
    { id: 'E82', at: minsAgo(12), customerId: cid('Patty Roberson'), channel: 'emergency call-back', symptoms: ['Toilet won\'t flush', 'Wet spot over the tank'],
      notes: 'Has a house full of guests this weekend.', status: 'waiting', truck: null, eta: null, texted: false },
    { id: 'E80', at: at(0, 6, 40), customerId: cid('Ron Banks'), channel: 'phone call', symptoms: ['Pump alarm beeping'],
      notes: 'Float switch stuck. Ray reset it on the way in; no pump-out needed.', status: 'resolved', truck: 'T1', eta: '25 min', texted: true, resolvedAt: at(0, 7, 35) }
  ];

  /* ---------- Feed + notifications ---------- */
  var activity = [
    { at: minsAgo(14), kind: 'lead', text: 'New quote request from Kayla Teague (Candler) · hot', route: '#/inquiries?id=I301' },
    { at: minsAgo(38), kind: 'emergency', text: 'Emergency call from Jim Hyatt, Maggie Valley: sewage in the basement', route: '#/emergencies' },
    { at: minsAgo(52), kind: 'lead', text: 'Realtor Melissa Garren called: inspection before a closing in 6 days', route: '#/inquiries?id=I303' },
    { at: minsAgo(70), kind: 'quote', text: 'Frank Trantham accepted quote Q2033 ($485)', route: '#/quotes/approved' },
    { at: at(0, 9, 12), kind: 'job', text: 'Truck 2 finished Jerry Rhymer, Hendersonville · 1,420 gal', route: '#/jobs/today' },
    { at: at(0, 8, 55), kind: 'job', text: 'Truck 1 finished the Cane Creek Smokehouse grease trap', route: '#/jobs/today' },
    { at: at(0, 7, 35), kind: 'emergency', text: 'Ron Banks\' pump alarm resolved by Ray (float switch)', route: '#/emergencies' },
    { at: at(-1, 16, 40), kind: 'invoice', text: 'Payment received from Joyce Plemmons · $395', route: '#/invoices' },
    { at: at(-1, 15, 2), kind: 'reminder', text: 'Pump-out reminders sent to 6 customers; 2 booked by replying', route: '#/maintenance' },
    { at: at(-1, 9, 0), kind: 'invoice', text: 'Dale Shook\'s invoice is now 69 days old (2nd reminder sent)', route: '#/invoices' }
  ];
  var notifications = [
    { id: 'N1', at: minsAgo(38), kind: 'emergency', text: 'New emergency: Jim Hyatt, Maggie Valley (sewage in basement)', route: '#/emergencies', read: false },
    { id: 'N2', at: minsAgo(70), kind: 'quote', text: 'Quote accepted: Frank Trantham, Clyde · $485', route: '#/quotes/approved', read: false },
    { id: 'N3', at: at(0, 7, 0), kind: 'invoice', text: 'Invoice overdue: Dale Shook, 70 days · $535', route: '#/invoices', read: false },
    { id: 'N4', at: minsAgo(12), kind: 'emergency', text: 'New emergency: Patty Roberson, Fletcher (toilet won\'t flush)', route: '#/emergencies', read: false }
  ];

  /* pump-outs per week, last 12 full weeks (oldest first) */
  var weekly = [29, 33, 31, 36, 34, 38, 42, 35, 31, 27, 36, 39];

  window.DEMO = {
    business: business, counties: counties, townCounty: townCounty, trucks: trucks, prices: prices,
    windows: ['7–9am', '8–10am', '10am–noon', '1–3pm', '3–5pm'],
    weekly: weekly,
    data: {
      v: 1,
      seedDay: dkey(T0),
      settings: { routeDays: routeDays, leadDays: 30, remindBy: 'text', onCall: 'T2', afterHours: false, business: business },
      customers: customers, inquiries: inquiries, quotes: quotes, jobs: jobs, emergencies: emergencies,
      invoices: I, activity: activity, notifications: notifications,
      paidRecent: [{ customerId: cid('Joyce Plemmons'), amount: 395, at: at(-1, 16, 40) }, { customerId: cid('Clyde Wells'), amount: 440, at: at(-9, 11, 0) }, { customerId: cid('Steve Brigman'), amount: 490, at: at(-14, 10, 0) }, { customerId: cid('Annie Hensley'), amount: 395, at: at(-20, 14, 0) }, { customerId: cid('Kevin Messer'), amount: 420, at: at(-27, 9, 0) }],
      web: {}       // per-website-lead state: { [leadId]: { status, truck, eta, ... } }
    }
  };
})();
