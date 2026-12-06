# Design research: Laurel Fork website

The niche doc names two reference sites. They are the north stars for this build: the homepage follows their visual approach (the work is shown, not described), while the text, photos, logo, colours and layout details are our own.

## North stars

| Site | What it does well | Taken | Not taken |
|---|---|---|---|
| abcsepticserviceflorida.com | The first screen is their work: a full-bleed job-site photo with several framed job photos laid over it. Dark bands with ragged edges between photo sections. Services shown as photo tiles with the name on the photo. A two-row "best work" photo strip. Reviews and FAQ set against job photos. | Job footage behind the hero with framed job photos on top. Photo on every service card. Two-row job-photo strip. Reviews on a darkened job photo. A dark trust strip with icons under the hero. | Their all-caps type, blue and navy palette, torn-paper edges, chevron "3 steps" boxes, Google map circle and any of their wording or photos. |
| sunshinecoastseptic.com.au | Plain and direct: a truck photo behind the headline with two call buttons ("book" and "urgent"). A large photo for each service. Three numbered steps. A service-area map. FAQ in expanding rows and a booking band at the end. | Two calls to action in the hero (quote and emergency). Big photos per service. A booking band near the end that ends in the quote form. | Their WordPress theme look, blue palette, any wording or photos. |

The Sunshine Coast site refuses automated browsers (HTTP 403), so it was read from the Internet Archive's copy of its HTML (July 2025). That copy has no stylesheets, so its layout is known but not its exact look.

## Design decisions and where they come from

1. **The hero shows the work.** A muted job-site loop plays behind the headline and four job photos are pinned over it (ABC's photo-over-photo hero, Sunshine's truck-photo hero). Our twist: the photos are pinned with tape and captioned like photos on a job board.
2. **The two hero buttons are a quote and an emergency call** (Sunshine).
3. **A dark trust strip with icons right under the hero** (ABC's insured / emergency / family-owned row), in our pine and mustard.
4. **Every service card has a photo with the name on it** (both sites).
5. **The work is shown in a moving two-row photo strip** (ABC's "Our Best Work"). Ours drifts in opposite directions, pauses on hover or focus, and has a caption on each photo.
6. **Reviews sit on a darkened job photo** (ABC).
7. **A photo-backed booking band before the quote form** (both sites end with a "ready to book" band). Ours asks a question that leads into the interval estimator's rule of thumb.
8. **Section edges look like a soil line:** a clay seam over pine. This is our own version of ABC's ragged edges.

## What stays ours

- The palette (pine, clay, mustard, cream) and the logo.
- The type: Big Shoulders Display headings in condensed caps (signage, not ABC's heavy Inter caps) with Libre Franklin body text, sentence-case section labels after a clay rule, and one coloured word per key heading. It replaced the earlier Fraunces / Work Sans pairing so the site doesn't share its type styling with any other site built from the skill.
- The tools neither site has: the due-date estimator with reminders, tank explorer, emergency checker, area checker, open-slot picker and the Darlene chat.
- All copy. None of the references' text, photos, logos or section layouts were reused.

## Inner pages (added with the full site, December 2026)

Before building the other nine pages, the references' inner pages were captured again (screenshots in the session's scratch `refs/` folder, not shipped):

| Reference page | What it does | What our page took |
|---|---|---|
| ABC: a single service-area page | Full-bleed job photo header, a dark panel with a long, town-specific paragraph (local streets, older riverfront lots, snowbird season), then the service list again | **Service Areas**: one section per county written about that county (mountain lots, rock, Helene flooding), with its route days and local Q&As. Ours adds a clickable county map and the area checker. |
| ABC: a gallery category | Photo header with the category name and a quote button, then a grid of job photos | **Gallery**: short photo header, category filters, a masonry grid of captioned job photos, a lightbox that says what the job was and links to booking that service. |
| ABC: reviews | Photo header, then a very long single column of reviews | **Reviews**: rating summary card with the star breakdown, filters (service, county, sort) and three columns of cards, owner replies on the low ones, and a dark band showing how we ask for reviews. |
| ABC: septic pumping | Truck photo header with a quote button, a ragged edge, then long-form text with photos | **Services**: photo header, one long section per service with its own photo, what's included, and the starting price. |
| Sunshine: contact | (Archive copy, unstyled) "Call for a pumpout / Need it urgent? Call now" above the contact form | **Contact**: three contact cards (call, text, email) before the form, and an orange "Sewage backing up? Call, don't message" band. |
| Sunshine: pump-outs | (Archive copy, unstyled) A short ticked list of reasons to call, then plain promises | Ticked "what you get" lists on Services and Emergency. |
| Sunshine: urgent pumpouts | **Not archived** by the Wayback Machine, so it couldn't be studied | **Emergency** was designed from the homepage emergency band and ABC's dark photo bands instead. |

Every inner page keeps the homepage pattern: a dark photo header with a clay soil-line edge, light content, and one photo-backed band before the footer. None of the references' text or photos were used.
