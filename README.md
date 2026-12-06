# Laurel Fork Septic & Pumping: website + owner dashboard

Demo site for a septic service & pumping company, built from the "Septic system service and Pumping companies" niche doc and the client's feature list (A. Customer-facing website, B. Owner Dashboard). It has two parts:

- **The public website:** ten pages plus the Darlene chatbot on every page.
- **The Owner Dashboard prototype** in `dashboard/`: a clickable screen for each of the eight dashboard sections, running on demo data with no backend. "Owner login" in every page's footer opens the sign-in screen (`dashboard/login.html`): the demo account is filled in, so one click on Sign in opens the dashboard, and any email and password work. Sign out returns to it.

Run it: `python3 -m http.server 8090` in this folder, then open http://localhost:8090 (website) and http://localhost:8090/dashboard/ (dashboard). The dashboard also works opened straight from the file (`dashboard/index.html`). Use the local server for the website: YouTube refuses embedded players on a `file://` page ("Error 153"), so there the explainer videos open on youtube.com instead.

**Demo tip:** book a pump-out on `booking.html` (or send the quote, emergency or contact form), then open the dashboard in the same browser. The lead is waiting at the top of New Inquiries, tagged "from the website".

## Feature list → where it lives

| Doc feature | Page / screen |
|---|---|
| 1. Homepage | `index.html`: video hero with pinned job photos, services, pumping-due calculator + reminders, tank explorer, emergency checker, area checker, job-photo strip, reviews, videos, FAQ, quote form |
| 2. Our Services | `services.html`: one photo-led section per service, what's included, starting price, "book this" |
| 3. Service Areas | `service-areas.html`: clickable county map (route days, towns), town/ZIP checker, a section per county with local Q&A |
| 4. Request a Quote | `quote.html`: price estimator that fills the quote form, open slots, quote form |
| 5. Emergency Service | `emergency.html`: live "front desk answering / on-call driver" status, what to do while you wait, emergency checker, ETA by county, after-hours pricing, call-back form |
| 6. Gallery | `gallery.html`: 16 captioned job photos, category filters, lightbox with job notes |
| 7. Reviews | `reviews.html`: 4.9 summary with star bars, filters by service / county / sort, 24 sample reviews with owner replies, how reviews are requested |
| 8. FAQ | `faq.html`: 32 questions in 8 groups, live search with highlights (`faq.html?q=alarm`), "Ask Darlene" when nothing matches |
| 9. Contact | `contact.html`: call / text / email cards, office hours with a live "open now" pill, message form |
| 10. Booking calendar | `booking.html`: service → calendar of that county's route days → two-hour window → details → confirmation text + "Add to my calendar" (.ics). Deep links: `booking.html?service=inspection&county=Henderson` |
| 11. AI chatbot | Darlene, bottom-right on every page (`assets/js/chatbot.js`) |
| B. Owner Dashboard | `dashboard/index.html`: Overview + New Inquiries, Pending Quotes, Approved Quotes, Today's Jobs, Emergency Requests, Completed Jobs, Pending Invoices, Upcoming Maintenance (routes in `docs/feature-map.md`) |

## Brand
| | |
|---|---|
| Company | Laurel Fork Septic & Pumping, LLC (fictional) |
| Tagline | "Septic pumping and repair in Western North Carolina since 1998." |
| Location | Fairview, NC: Buncombe, Henderson, Haywood, Madison counties |
| Logo | `assets/img/logo.svg`: pine rounded square, cream two-peak ridgeline, mustard creek forking into a "Y" (the "fork") |
| Colors | Pine `#1E3A2F`, Pine-2 `#2C5242`, Clay `#B8582E`, Mustard `#E2A93B`, Cream `#F5EFE3`, Sage `#A9BCA9` |
| Fonts | **Big Shoulders Display** 700/800/900 for headings, buttons, prices and labels; **Libre Franklin** 400–700 (+400 italic) for body text. Both SIL Open Font Licence, loaded from Google Fonts |
| Type styling | Condensed, all-caps headings with normal tracking, like truck-door and yard-sign lettering; big headline scale (h1 about 4.3× body). Body 18px / 1.55. Section labels are plain sentence case after a short clay rule. One word per key heading is picked out in clay or mustard (`.hl`). Buttons use the heading face in caps; FAQ questions and reviews stay in the body face so they read easily. Recorded in the septic skill's typography ledger so no later site reuses it |
| Feel | Plain, established local trade business that shows its work: job footage behind the hero, pinned job photos, photo-led service cards and a moving strip of job photos. Follows the two reference sites in the niche doc (see `docs/design-research.md`) |
| Chatbot | "Darlene" office chat: polite and to the point, says up front that it's an automated assistant |
| Phone / email | (828) 555-0142 (555-01xx is a reserved fictional range) · office@laurelforkseptic.com |

## Replace before going live
- Phone, email, street address and NC certification number (all fictional).
- **Reviews:** the 24 reviews on `reviews.html`, the homepage quotes and the 4.9 / 612 count are samples (the page says so with a "Sample reviews for this demo" tag). Replace with the real Google reviews, or embed them, and put the real review link in the sample text ("[review link]").
- Company facts: "since 1998", three trucks and their drivers (Ray, Dustin, Luis), "crew of eleven", Karen and Darlene at the front desk.
- **Prices:** the service prices, the estimator's add-ons (`assets/js/pages.js`, block 2) and the $150 after-hours charge.
- **Route days and windows:** Buncombe Mon/Wed/Fri, Henderson Tue/Thu, Haywood Tue/Fri, Madison Thu, and the four arrival windows. They're in `main.js` (`LF_AREAS`) and `pages.js` (`ROUTE`, `WINDOWS`).
- **Demo data in the interactive tools:** the booking calendar's availability and the homepage's "Next available pump-out times" are generated from today's date (labelled "Demo calendar" / "Sample times"). Connect them to the real schedule. The area checker's town and ZIP lists should match the real service area.
- **Owner Dashboard:** everything in `dashboard/assets/demo-data.js` is invented (customers, addresses, jobs, invoices, amounts). The prototype saves changes in the browser only; `docs/back-office.md` describes the real backend.
- **Gallery captions:** the towns and job notes on `gallery.html` are invented to go with stock photos. Replace with the company's own job photos and notes.
- **Stock photos:** all 17 in `assets/img/photos/` (see CREDITS.md). Replace with the company's own crew, truck and job photos. The hero, the service photos and the gallery matter most: that's where visitors judge the work.
- **Hero video:** `assets/video/hero-loop.mp4` is a 16-second seamless loop of slow pans across four of the stock photos, rendered by `tools/hero-loop.py` (`python3 tools/hero-loop.py assets/img/photos | ffmpeg -f rawvideo -pix_fmt rgb24 -s 1280x720 -r 30 -i - ...`). Replace it with 8–12 seconds of the company's own footage, 1280px wide, no sound, under 2 MB, and save a still from it as `hero-loop.jpg`.
- **Videos:** the four explainers are fine to keep, but the best addition is an owner-shot video, featured first in the videos section.
- **Forms:** nothing is actually sent. Wire `LF_leads.capture()` in `assets/js/leads.js` to the CRM or an API endpoint.

## Check with a local expert
- Pumping intervals: the calculator uses Penn State Extension's pumping-frequency table, capped at five years. Confirm that matches what Buncombe/Henderson/Haywood/Madison County Environmental Health recommend.
- Real estate inspections: the report format lenders and closing attorneys in the area expect, and the NC rules in 15A NCAC 18E for inspections and repair permits.
- Post-Helene advice (FAQ, chatbot, emergency checker): check the current guidance from NCDHHS and the county health departments on flooded septic systems.
- The emergency checker's urgency levels and wording, and the tank explorer's descriptions, should be read by the owner or a certified operator before launch.

## Files
```
index.html, services.html, service-areas.html, quote.html, emergency.html,
gallery.html, reviews.html, faq.html, contact.html, booking.html   the ten public pages
assets/css/style.css   shared styles + homepage
assets/css/pages.css   inner-page styles (page headers, county map, estimator, gallery, reviews, FAQ, booking…)
assets/js/main.js      nav, due-date calculator, area checker (LF_AREAS / LF_lookupArea), open slots, quote form
assets/js/leads.js     lead pipeline: area filter, duplicate check, qualification, summary; saves to localStorage "lf_inbox"
assets/js/tools.js     emergency checker, tank explorer, click-to-play video facade, hero video pause, job-photo strip
assets/js/pages.js     inner pages: county map, price estimator, emergency status + call-back, gallery lightbox,
                       review filters, FAQ search, contact hours + form, booking calendar
assets/js/chatbot.js   Darlene chatbot (local intent matching)
assets/img/logo.svg    logo mark
assets/img/photos/     stock job-site photos (stand-ins)
assets/video/          hero-loop.mp4/.jpg (hero background) + local thumbnails for the embedded YouTube videos
dashboard/             Owner Dashboard prototype (login.html, index.html, assets/dashboard.css, dashboard.js, demo-data.js)
tools/sync-chrome.py   copies the shared top bar, header, footer, chat widget and credits into every page
tools/hero-loop.py     renders the hero background loop from photos
docs/feature-map.md    every doc feature → page or dashboard route, and the shared lead fields
docs/design-research.md  what we took from the two reference sites (home and inner pages), and what we didn't
docs/back-office.md    what the real backend needs behind each dashboard screen
CREDITS.md             credits and licences for every photo and video
```

**Editing the header or footer:** change the templates in `tools/sync-chrome.py` and run `python3 tools/sync-chrome.py`. It rewrites the region between `<!-- chrome:top -->` / `<!-- /chrome:top -->` and `<!-- chrome:bottom -->` / `<!-- /chrome:bottom -->` on every page and marks the current page in the nav. Don't edit those regions by hand.

## Interactive features
| Feature | Where | Question it answers |
|---|---|---|
| Pump-out interval estimator | Homepage, Pumping reminders | "When am I due?" (signs people up for reminders) |
| Tank explorer | Homepage | "What's actually in the ground, and what do you check?" (8 tappable parts on an SVG cross-section) |
| Emergency checker | Homepage, Emergency | "Do I call now or book?" (symptoms → call now / book this week / worth a check) |
| Service-area checker | Homepage, Service Areas, Booking | "Do you come to my town?" |
| County map | Service Areas | "Which days are you on my side of the mountains?" |
| Price estimator | Quote, linked from Services | "What will it cost me?" (service, tank size, lids, hose distance, timing → price or range, sent into the quote form) |
| Live office status | Emergency, Contact | "Will someone pick up right now?" |
| Gallery filters + lightbox | Gallery | "Have they done a job like mine?" |
| Review filters | Reviews | "What do people near me say about this service?" |
| FAQ search | FAQ | "Is my question answered?" (falls back to Darlene) |
| Booking calendar | Booking | "When can you come?" (only that county's route days, real arrival windows, confirmation text, .ics) |
| Open-slot picker | Homepage quote form, Quote | "When can you come?" (demo times) |

Without JavaScript, each one falls back to static text: the interval rule of thumb, the full list of tank parts with descriptions, and the urgency rule in a sentence.

## How the homepage shows the work
- **Hero:** a muted 10-second job-site loop plays behind the headline, darkened so the text stays readable. It has a pause button and stays paused for visitors who have reduced motion turned on. Four job photos are pinned over it with short captions. On phones the photos move above the headline so they're on the first screen.
- **Trust strip:** dark band directly under the hero, with icons.
- **Services:** every card has its own job photo with the service name over it.
- **"Installs, repairs and pump-outs":** two rows of job photos drifting in opposite directions. Hovering or focusing it pauses the drift; with reduced motion it becomes a row you scroll yourself.
- **Reviews** sit on a darkened job photo, and a **"When was your tank last pumped?"** band with two pinned photos leads into the quote form.

## Related videos
"Short videos worth watching" sits between Reviews and FAQ: one featured explainer with four takeaways written in our own words, plus three smaller ones. They use a click-to-play facade, so nothing loads from YouTube (only `youtube-nocookie.com`, and only after a click). Thumbnails are stored locally in `assets/video/`.
- How Does a Septic System Work? (Southwest Environmental Finance Center, 2:51)
- Are You Septic Smart? (NH Department of Environmental Services, 3:19)
- Signs of a Failing Septic System (Mississippi State University Extension, 1:14)
- Septic Systems: What to Do After Severe Weather (OkstateWater, Oklahoma State University, 1:41)


## Feature-doc coverage (niche doc)
- **Retention system:** the homepage's "We remember your tank" section and due-date calculator, plus the dashboard's Upcoming Maintenance screen (reminders, bulk remind, book).
- **Website:** all ten pages above, plus the chatbot.
- **Lead generation:** the quote form, booking calendar, emergency call-back, contact form, reminder sign-up and chatbot all go through `LF_leads.capture()` in `leads.js`. It filters by service area, catches duplicates (same phone or address within 30 days), tiers each lead as hot, warm or cold with reasons, writes a one-paragraph summary and hands the lead to the dashboard.
- **Owner Dashboard:** the eight sections from the client's list, as a prototype.
- **Not built (on request):** the Compliance Gap Detector and the AI integrations with existing septic software. `docs/back-office.md` describes their screens and data flows.

## Photos
(Full credits in CREDITS.md.) The photos in `assets/img/photos/` are real job-site photos, freely licensed, but none show this company:
- `hero-pumping`, `pump-out`, `truck-hoses`: Yellowstone National Park on Flickr, public domain
- `risers`, `drainfield-chambers`: GlissMedia on Flickr, CC BY-SA 2.0
- `grease-trap`: peretzpup on Flickr, CC BY-SA 2.0
- `asheville-i26`: pom'. on Flickr, CC BY-SA 2.0
- `install-trench`: Jonathan Billinger (geograph.org.uk), CC BY-SA 2.0
- `tank-in-hole`, `tank-fiberglass`: Project Kei, `tank-concrete`: Nonztp (cropped), all CC BY-SA 4.0
- `tank-gravel-bed`: SuSanA Secretariat, CC BY 2.0
- `tank-outlet`, `pipes-red-clay`, `trench-woods`, `slope-trench`: Soil Science from Raleigh (some cropped), CC BY 2.0
- `lids-lawn`: Wikideas1, CC0

Credits and links are in the "Photo and video credits" section of every page's footer. CC BY-SA requires that credit, so keep it as long as those photos are on the site. Before going live, replace these with the company's own crew and truck photos and remove the credits as you go. I didn't use photos that show another company's name or branding, or a person who could be identified.

## Chatbot
`chatbot.js` answers from keyword intents so the demo works offline: prices, pump frequency, town lookup, booking, photos of past jobs, reviews, emergencies, inspections, drainfields, Helene flood checks, risers, grease traps, additives, payments and hours. Each answer links to the page that covers it (booking, quote, service areas, emergency, gallery, reviews, FAQ). When it can't answer, it collects a name and phone number, and that request reaches the dashboard's New Inquiries like any other lead. To use a real model, replace `answer()` with a call to your backend and use `window.LF_PERSONA` as the system prompt.
