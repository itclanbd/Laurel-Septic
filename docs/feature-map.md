# Feature map

Source: the feature list the client sent on 2026-12-03 (A. Customer-facing website, B. Owner Dashboard), with the two reference sites abcsepticserviceflorida.com and sunshinecoastseptic.com.au. Names below are the doc's own wording.

## B. Owner Dashboard → `dashboard/` (clickable prototype, demo data, no backend)

| # | Doc section | Route | Screen pattern | Done |
|---|---|---|---|---|
| – | (Overview) | `#/` | Greeting, KPI tiles, today's queue, one card per section below, activity feed, "Take the tour" | ☑ |
| 1 | New Inquiries | `#/inquiries` | Lead inbox: channel icons, hot / warm / cold tags with reasons, duplicate-merge banner, AI summary, "Draft quote" → creates a pending quote. Also shows leads sent from the website in this browser (`localStorage.lf_inbox`) | ☑ |
| 2 | Pending Quotes | `#/quotes/pending` | Quote list + quote builder (line items, AI draft label), send / resend / mark approved, age in days | ☑ |
| 3 | Approved Quotes | `#/quotes/approved` | Accepted quotes waiting for a date: schedule onto a route day → becomes a job | ☑ |
| 4 | Today's Jobs | `#/jobs/today` | Jobs by truck and route side, status steps (scheduled → on the way → on site → done), "text the customer" actions, route-day board | ☑ |
| 5 | Emergency Requests | `#/emergencies` | Pinned urgent list with time waiting, on-call driver, assign truck, ETA text, resolve. Website leads with need = emergency land here too | ☑ |
| 6 | Completed Jobs | `#/jobs/completed` | This week's finished jobs with gallons, photos, report status; "Send report", "Create invoice" | ☑ |
| 7 | Pending Invoices | `#/invoices` | Unpaid invoices oldest first, ageing buckets, one-click resend, mark paid, total outstanding | ☑ |
| 8 | Upcoming Maintenance | `#/maintenance` | Properties due in the next 60 days and not booked, interval and last pump-out, "Send reminder" (SMS preview), bulk remind, book | ☑ |
| – | Schedule (supports 4 and the website's Booking Calendar) | `#/schedule` | Week board by county route day | ☑ |
| – | Settings | `#/settings` | Business details, route days, Reset demo data | ☑ |

## A. Customer-facing website (public pages)

| # | Doc page | File | Main content and interactive parts | Done |
|---|---|---|---|---|
| 1 | Homepage | `index.html` | Built earlier: video hero with pinned job photos, services, reminders calculator, tank explorer, emergency checker, area checker, job-photo strip, reviews, videos, FAQ, quote form | ☑ |
| 2 | Our Services | `services.html` | Photo header; one photo-led section per service with what's included, price and a "book this" link; price estimator teaser; steps | ☑ |
| 3 | Service Areas | `service-areas.html` | Photo header; clickable county map (route days, towns, "what we see here" notes per county); town/ZIP checker; county sections with local Q&A | ☑ |
| 4 | Request a Quote | `quote.html` | Price estimator (service, tank size, lid depth, hose distance → range) that fills the quote form; quote form with open slots | ☑ |
| 5 | Emergency Service | `emergency.html` | Call-first header, "is it an emergency?" checker, what to do while you wait, after-hours pricing, ETA by county, call-back form | ☑ |
| 6 | Gallery | `gallery.html` | Filterable job-photo grid (pump-outs, tanks & installs, drainfields & lines, risers & lids, commercial) with a lightbox: job notes and a "book this" link | ☑ |
| 7 | Reviews | `reviews.html` | Rating summary with bars, filter by service and county, wall of reviews, how we ask for reviews | ☑ |
| 8 | FAQ | `faq.html` | Searchable FAQ in groups, with "ask Darlene" fallback | ☑ |
| 9 | Contact | `contact.html` | Phone / text / email cards, live "open now" office hours, message form, address, county route days | ☑ |
| 10 | Booking calendar | `booking.html` | Step-by-step booking: service → month calendar with route-day availability → arrival window → details → confirmation | ☑ |
| 11 | AI chatbot | all pages | Darlene chat widget (`assets/js/chatbot.js`), links to the right page for each answer | ☑ |

## Shared data shape (website ↔ dashboard)

Every website form sends its lead through `LF_leads.capture()` (`assets/js/leads.js`). The full lead is also saved in this browser under `localStorage["lf_inbox"]` (newest last, at most 50), so the dashboard can show it in New Inquiries (and Emergency Requests when `need === "emergency"`). Fields:

```
id, at (ISO), channel ("quote form" | "booking calendar" | "emergency call-back" | "contact form" | "reminder" | "Darlene chat"),
name, phone, email, address, need, lastPumped, notes, message, slot, pref ("text" | "call" | "email"), source,
area { status: "in" | "nearby" | "out" | "unknown", county, days },
qual { tier: "hot" | "warm" | "cold", score, reasons[] }, summary, duplicateOf { id, at, channel }
```

`dashboard/assets/demo-data.js` uses the same field names for its demo inquiries.

## Verified (2026-12-03)

- Website: all ten pages load with no console or network errors and no sideways scrolling at 1440px and 390px. A scripted run used the booking calendar end to end, the estimator → quote form hand-off, and the quote, emergency, contact and chat forms; each lead reached `lf_inbox`.
- Dashboard: all 11 routes and the 8-step tour work over http and from `file://` (1440 / 1024 / 390), with no console errors. Leads sent from the website show up in New Inquiries tagged "From the website", and the emergency call-back is also pinned in Emergency Requests.
