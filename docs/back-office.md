# Laurel Fork: back-office modules (UI and data flows)

The public website (ten pages) is built, and so is a clickable **prototype** of the Owner Dashboard in `dashboard/` (behind the "Owner login" footer link). The prototype runs on demo data in the browser with no backend. This document describes what each screen needs from a real backend, so the build can be scoped. Module names follow the niche feature doc.

**How the prototype joins up with the website:** every form on the site (quote, booking calendar, emergency call-back, contact, reminder sign-up, Darlene chat) calls `LF_leads.capture()`, which saves the full lead to `localStorage["lf_inbox"]`. The dashboard reads that key and shows those leads at the top of *New Inquiries* (and booked ones under *Today's Jobs* / *Emergency Requests* where they fit), so a demo can go from "customer books online" to "office sees it" in one browser. In the real build, `capture()` posts to the API instead and the dashboard reads from the database. The lead fields are listed in `docs/feature-map.md`.

All modules share one data model:

| Entity | Key fields |
|---|---|
| Customer | name, phones, email, contact preference, segment, opted-in channels |
| Property | address, county, tank size, compartments, lid depth / riser, drainfield type, permit no. |
| Job | property, type (pump-out, inspection, repair, emergency, grease), crew, truck, scheduled / completed, gallons pumped, photos, notes, invoice |
| Document | property or job, type (pump-out record, inspection report, permit, manifest, insurance cert, operator licence), issued, expires, file |
| Lead | output of `assets/js/leads.js`: channel, essentials, area match, duplicate link, tier and reasons, summary |

---

## 1. Automated customer retention

**Screens:** *Customers* (searchable list with segment chips), *Property timeline* (every job, photo and document for one tank), *Reminders queue*.

| Feature | How it works |
|---|---|
| Service history | Each completed job is written to the property timeline. It stays with the property when the owner changes, so a new buyer gets the history. |
| Maintenance due tracking | `next_due = last_pumped + interval(tank size, household size, disposal)`. This is the same table the homepage calculator uses. Commercial grease traps use a fixed cycle (30/60/90 days). |
| SMS / email reminders | Sent 21 days before `next_due` on the customer's preferred channel. The SMS offers two numbered slots from the route for that side of the county ("Reply 1 or 2"). |
| Repeat booking | A reply of `1` or `2` books that slot and texts a confirmation. A reply of `3` (or anything else) creates a call-back task for the office. |
| Missed maintenance follow-up | No booking 14 days after `next_due` → one gentle follow-up. Still nothing after 45 days → flagged for a call. No further automated messages after that. |
| Segmentation | Segments: homeowner, landlord / multi-property, realtor, commercial (grease), post-Helene check, out of area. Each segment has its own reminder copy and timing. |
| Review request | Sent 2 days after a completed job, only when the job has no complaint or callback flag. |
| Reactivation | No job in 6 years or more → one welcome-back message with the notes from the last visit and a reduced rate. Unsubscribes are honoured permanently. |

## 2. Owner dashboard

One page with a card per queue. Each card opens a filtered list. **Prototype:** `dashboard/index.html#/overview` and one route per queue (see `docs/feature-map.md`).

- **New inquiries:** leads from the quote form, chat, reminder sign-ups and phone calls, sorted hot → warm → cold. Each row shows the lead summary. Duplicates are folded under the original.
- **Pending quotes / approved quotes:** quotes drafted from a lead, and quotes the customer has accepted by SMS or email link.
- **Today's jobs:** jobs by truck and route side, with the arrival-window texts already sent.
- **Emergency requests:** pinned to the top with an audible alert. Shows the on-call driver.
- **Completed jobs:** this week's jobs, each with photos, gallons pumped and report status.
- **Pending invoices:** unpaid invoices, oldest first, with one-click resend.
- **Upcoming maintenance:** properties due in the next 60 days that haven't been booked yet. This queue is where the retention module meets the schedule.

## 3. Compliance gap detector

**Screen:** *Compliance*. A checklist for each property and job, plus a company-wide gap report.

| Check | Rule |
|---|---|
| Missing documents | A job type needs a document that isn't attached, e.g. an inspection with no written report, or grease pumping with no manifest. |
| Incomplete service records | A required field is empty, e.g. gallons, compartments pumped, baffle condition, crew, photos. |
| Missing inspection details | A real-estate inspection report is missing items the county or lender form requires. |
| Pump-out record tracking | Every pump-out has a hauling and disposal record that matches the truck's daily log. |
| Document expiry alerts | Operator licence, insurance certificate, truck permits and county permits get alerts at 60, 30 and 7 days before expiry. |
| Inconsistent information | The same property shows different tank sizes on different jobs, an address doesn't match its permit, or gallons pumped exceed tank capacity. |
| Compliance checklist | Each property and job is shown as red, amber or green against the rules above. |
| AI gap report | Each week, the model reads the open flags and writes a short plain-English report: what's missing, who owns it, and what to fix first. |

The rule checks run in code. The model only writes the report, so a model error can never mark a record as compliant.

## 4. AI integration with existing septic software

This module connects to whatever job software the company already uses (for example a field-service CRM with an API or CSV export). It does not replace that software.

- **AI business assistant:** office staff ask in plain language ("who's overdue in Haywood?", "what did we charge the Cane Creek job last time?") and get answers from synced data.
- **AI quote and estimate:** drafts a quote from the lead summary, property history and price list. A person approves it before it's sent.
- **AI customer data intelligence:** finds duplicate customers across systems, fills in missing tank sizes from past jobs, and suggests a segment for each customer.
- **AI job management:** suggests route order and truck assignment for each side of the county, and flags jobs likely to need a longer hose or a second visit.
- **AI communication:** drafts SMS and email replies in the office's voice (the same persona as the chatbot, `window.LF_PERSONA`).
- **AI business analytics:** weekly summary of jobs, revenue, reminder conversion, review rate and lead sources.

## 5. Lead generation automation

The front-end half is built and running in `assets/js/leads.js`. Every channel on the page sends its lead through `LF_leads.capture()`:

1. **Multi-channel capture:** quote form, reminder sign-up and Darlene chat (a phone number typed anywhere in the chat counts). Phone calls and Facebook / Google lead forms would post into the same pipeline from the backend.
2. **Service-area filtering:** the address or town is matched to a county and its run days, or marked nearby or out of area. Out-of-area leads are marked "refer out" and the customer is told so on screen.
3. **Duplicate detection:** the same phone number, or the same normalised address, within 30 days is linked to the earlier lead. The customer sees "we've added this to your request" instead of a second confirmation.
4. **Lead qualification:** a hot / warm / cold tier with reasons (active backup, real-estate deadline, overdue, drainfield work, commercial, picked a slot, outside area).
5. **Lead summary:** one paragraph the office can act on without opening the form. The demo builds it from rules. In production the backend sends the lead to the model and stores the model's summary.

Hook point: the `console.info` at the end of `capture()` becomes a POST to the backend, which stores the lead and shows it in **New inquiries** on the dashboard.
