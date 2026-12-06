#!/usr/bin/env python3
"""Write the shared page chrome (top bar + header/nav, footer + mobile bar + chat + toast)
into every page of the site, so the nav and footer stay identical everywhere.

Each page marks the two regions:
    <!-- chrome:top --> ... <!-- /chrome:top -->
    <!-- chrome:bottom --> ... <!-- /chrome:bottom -->
Edit the templates below, then run:  python3 tools/sync-chrome.py
The current page's nav link gets aria-current="page".
"""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGES = ["index.html", "services.html", "service-areas.html", "quote.html", "emergency.html",
         "gallery.html", "reviews.html", "faq.html", "contact.html", "booking.html"]

NAV = [
    ("services.html", "Services", ""),
    ("service-areas.html", "Service Areas", ""),
    ("gallery.html", "Gallery", ""),
    ("reviews.html", "Reviews", ""),
    ("faq.html", "FAQ", ""),
    ("contact.html", "Contact", ""),
    ("emergency.html", "Emergency", "nav__emergency"),
]

TOP = """<div class="topbar">
  <div class="wrap topbar__in">
    <p><span class="pulse" aria-hidden="true"></span> Sewage backing up? We answer 24/7: <a href="tel:+18285550142">(828) 555-0142</a></p>
    <p class="topbar__hours">Office: Mon–Fri 7am–6pm, Sat 8am–noon · <a href="quote.html"{quote_cur}>Get a price</a></p>
  </div>
</div>

<header class="site-head" id="top">
  <div class="wrap site-head__in">
    <a class="brand" href="index.html" aria-label="Laurel Fork Septic &amp; Pumping, home">
      <img src="assets/img/logo.svg" alt="" width="44" height="44">
      <span class="brand__text">
        <strong>Laurel Fork</strong>
        <small>Septic &amp; Pumping · Since 1998</small>
      </span>
    </a>

    <button class="nav-toggle" aria-expanded="false" aria-controls="nav">
      <span></span><span></span><span></span><span class="sr">Menu</span>
    </button>

    <nav id="nav" class="nav" aria-label="Main">
{links}
      <a class="nav__login" href="dashboard/login.html" title="Owner login"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg><span class="nav__login-txt">Owner login</span></a>
      <a class="btn btn--small" href="booking.html"{book_cur}>Book Online</a>
    </nav>
  </div>
</header>"""

BOTTOM = """<footer class="foot">
  <div class="wrap foot__in">
    <div class="foot__brand">
      <img src="assets/img/logo.svg" alt="" width="40" height="40">
      <p><b>Laurel Fork Septic &amp; Pumping</b><br>Septic pumping and repair in Western North Carolina since 1998.</p>
    </div>
    <div>
      <h4>Services</h4>
      <a href="services.html#pumping">Septic pumping</a>
      <a href="services.html#inspections">Real estate inspections</a>
      <a href="services.html#drainfields">Drainfields</a>
      <a href="services.html#risers">Risers &amp; lids</a>
      <a href="services.html#grease">Grease traps</a>
      <a href="emergency.html">24/7 emergency</a>
    </div>
    <div>
      <h4>Company</h4>
      <a href="service-areas.html">Service areas</a>
      <a href="gallery.html">Gallery</a>
      <a href="reviews.html">Reviews</a>
      <a href="faq.html">FAQ</a>
      <a href="contact.html">Contact</a>
    </div>
    <div>
      <h4>Book</h4>
      <a href="booking.html">Book online</a>
      <a href="quote.html">Request a quote</a>
      <a href="tel:+18285550142">(828) 555-0142</a>
      <a href="mailto:office@laurelforkseptic.com">office@laurelforkseptic.com</a>
      <p class="foot__small">1180 Old Cane Creek Rd<br>Fairview, NC 28730</p>
    </div>
  </div>
  <div class="wrap foot__base">
    <p>© <span id="yr">2026</span> Laurel Fork Septic &amp; Pumping, LLC · NC On-Site Wastewater cert. #4127-I · Licensed &amp; insured</p>
    <a href="dashboard/login.html">Owner login</a>
  </div>
  <details class="wrap credits">
    <summary>Photo and video credits</summary>
    <p>
      Pump truck photos: <a href="https://www.flickr.com/photos/80223459@N05/52164686492">1</a>, <a href="https://www.flickr.com/photos/80223459@N05/48266809926">2</a>, <a href="https://www.flickr.com/photos/80223459@N05/48266814481">3</a> by Yellowstone National Park (public domain).
      Installation photos: <a href="https://www.flickr.com/photos/40333667@N06/6173838412">risers</a> and <a href="https://www.flickr.com/photos/40333667@N06/6173314971">drainfield</a> by GlissMedia.
      <a href="https://www.flickr.com/photos/60436643@N00/3448771431">Grease trap</a> by peretzpup.
      <a href="https://www.flickr.com/photos/146832554@N06/44914081791">Asheville</a> by pom'.
      These are licensed <a href="https://creativecommons.org/licenses/by-sa/2.0/">CC BY-SA 2.0</a>.
      <a href="https://commons.wikimedia.org/w/index.php?curid=170104778">Tank in red clay</a> by Jonathan Billinger (CC BY-SA 2.0);
      <a href="https://commons.wikimedia.org/w/index.php?curid=90724340">tank with risers</a> and <a href="https://commons.wikimedia.org/wiki/File:Japanese_septic_tank.jpg">fiberglass tank</a> by Project Kei, and
      <a href="https://commons.wikimedia.org/wiki/File:Septic_tank_1.jpg">concrete tank</a> by Nonztp, cropped (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>);
      <a href="https://commons.wikimedia.org/wiki/File:Septic_Tank_(3190648345).jpg">tank in gravel</a> by SuSanA Secretariat and
      <a href="https://commons.wikimedia.org/wiki/File:Septic_Systems_and_Steep_Slopes_(33)_(5097752780).jpg">tank outlet</a>,
      <a href="https://commons.wikimedia.org/wiki/File:Off-Site_Septic_Systems_(24)_(5097134293).jpg">pipes in red clay</a>,
      <a href="https://commons.wikimedia.org/wiki/File:Off-Site_Septic_Systems_(36)_(5097137815).jpg">drainfield in the woods</a> and
      <a href="https://commons.wikimedia.org/wiki/File:Septic_Systems_and_Steep_Slopes_(17)_(5097149273).jpg">line on a slope</a> by Soil Science from Raleigh, some cropped (<a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>);
      <a href="https://commons.wikimedia.org/wiki/File:Septic_tank_image_01.jpg">tank lids</a> by Wikideas1 (CC0).
      Hero video: made from the pump truck, fiberglass tank and gravel-bed tank photos credited above (CC BY-SA 4.0).
      Videos are embedded from YouTube and belong to their channels: Southwest Environmental Finance Center, NH Department of Environmental Services, Mississippi State University Extension, OkstateWater.
    </p>
  </details>
</footer>

<div class="mbar">
  <a href="tel:+18285550142">Call</a>
  <a href="quote.html">Get a quote</a>
</div>

<div class="chat" id="chat">
  <button class="chat__launch" id="chatLaunch" aria-expanded="false" aria-controls="chatPanel">
    <span class="chat__avatar">D</span>
    <span class="chat__label">Questions? <b>Chat with us</b></span>
  </button>
  <section class="chat__panel" id="chatPanel" aria-label="Chat with Darlene" hidden>
    <header class="chat__head">
      <span class="chat__avatar">D</span>
      <div><b>Darlene</b><small>Laurel Fork Septic · office chat</small></div>
      <button class="chat__close" id="chatClose" aria-label="Close chat">×</button>
    </header>
    <div class="chat__log" id="chatLog" aria-live="polite"></div>
    <div class="chat__chips" id="chatChips"></div>
    <form class="chat__form" id="chatForm">
      <input id="chatInput" placeholder="Type your question…" autocomplete="off" aria-label="Your message">
      <button aria-label="Send">➤</button>
    </form>
  </section>
</div>

<div class="toast" id="toast" role="status" hidden></div>"""


def top_for(page):
    cur = ' aria-current="page"'
    links = []
    for href, label, cls in NAV:
        attrs = f' class="{cls}"' if cls else ""
        attrs += cur if href == page else ""
        links.append(f'      <a href="{href}"{attrs}>{label}</a>')
    return TOP.format(links="\n".join(links),
                      book_cur=cur if page == "booking.html" else "",
                      quote_cur=cur if page == "quote.html" else "")


def region(html, name, body, page):
    pat = re.compile(r"(<!-- chrome:%s -->\n).*?(\n<!-- /chrome:%s -->)" % (name, name), re.S)
    if not pat.search(html):
        raise SystemExit(f"{page}: missing <!-- chrome:{name} --> markers")
    return pat.sub(lambda m: m.group(1) + body + m.group(2), html, count=1)


def main():
    for page in PAGES:
        path = ROOT / page
        if not path.exists():
            print(f"skip {page} (not there yet)")
            continue
        html = path.read_text(encoding="utf-8")
        new = region(html, "top", top_for(page), page)
        new = region(new, "bottom", BOTTOM, page)
        if new != html:
            path.write_text(new, encoding="utf-8")
            print(f"updated {page}")
        else:
            print(f"ok      {page}")


if __name__ == "__main__":
    main()
