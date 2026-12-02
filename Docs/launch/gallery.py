"""Writes the Product Hunt gallery pages (slide-N.html). Run capture-screens.mjs first, then render.mjs.
Screens in screens/ come from the app's demo data, except record-live.png (the live Record page)."""
ICON = '<svg viewBox="0 0 32 32"><path fill="#fff" d="M4 7a3 3 0 0 1 3-3h18a3 3 0 0 1 3 3v5a4 4 0 0 0 0 8v5a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-5a4 4 0 0 0 0-8z"/><path fill="#0f5c56" d="M14 10h4v4h4v4h-4v4h-4v-4h-4v-4h4z"/></svg>'
CSS = """
* { box-sizing: border-box; margin: 0; }
html, body { width: 1270px; height: 760px; overflow: hidden; }
body { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', Arial, sans-serif;
  background: radial-gradient(circle at 85% 15%, #17786f 0, #0f5c56 45%, #0a403c 100%); color: #fff;
  display: flex; align-items: center; gap: 64px; padding: 0 90px; }
.text { flex: 1 1 0; }
.brand { display: flex; align-items: center; gap: 12px; font-size: 24px; font-weight: 700; color: #cfe7e3; }
.brand svg { width: 38px; height: 38px; }
.step { margin-top: 44px; font-size: 18px; font-weight: 700; letter-spacing: 2px; text-transform: uppercase; color: #8fd3c8; }
h1 { font-size: 56px; line-height: 1.07; letter-spacing: -1.3px; font-weight: 800; margin: 14px 0 22px; }
p { font-size: 25px; line-height: 1.4; color: #cfe7e3; max-width: 620px; }
.note { margin-top: 34px; font-size: 17px; color: #9cc9c2; }
.phone { flex: 0 0 auto; width: 318px; height: 676px; border-radius: 46px; background: #0b1413; padding: 11px;
  box-shadow: 0 30px 70px rgba(0,0,0,.45), inset 0 0 0 2px #2a3a38; }
.phone img { width: 296px; height: 641px; border-radius: 36px; display: block; object-fit: cover; object-position: top; }
.stats { display: flex; gap: 20px; margin-top: 30px; }
.stat { background: rgba(255,255,255,.1); border-radius: 18px; padding: 16px 22px; }
.stat b { display: block; font-size: 44px; letter-spacing: -1px; }
.stat span { font-size: 17px; color: #cfe7e3; }
"""
SLIDES = [
  dict(img="analysis-top", step="1 · Check", title="See the real chance your ticket wins",
       body="Add your football ticket. Every leg gets a Low, Medium or High risk rating, and the weakest leg is called out.",
       note="Sample ticket. Estimates from past results, not guarantees."),
  dict(img="analysis-swaps", step="2 · Swap", title="Swap a risky pick for a better-supported one",
       body="For risky legs, it suggests up to two markets in the same match, with the numbers behind them. You decide.",
       note="Sample ticket. Safer markets usually pay lower odds."),
  dict(img="saved", step="3 · Follow up", title="See how your picks did, misses included",
       body="Save the ticket to a private link, no account needed. After the games: x of y games won, as you picked it and with your swaps.",
       note="Sample ticket."),
  dict(img="record-live", step="Honest by design", title="Every suggestion published, won or lost",
       body="Nothing is removed. Where we offered a swap, compare the original picks with ours:",
       stats=[("36%", "original picks<br>16 won · 29 lost"), ("86%", "our suggested swaps<br>76 won · 12 lost")],
       note="Live track record, 2 Dec 2026. Small sample so far; safer markets pay lower odds. 18+"),
]
for i, s in enumerate(SLIDES, start=2):
    stats = "".join(f'<div class="stat"><b>{v}</b><span>{l}</span></div>' for v, l in s.get("stats", []))
    html = f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><style>{CSS}</style></head><body>
<div class="text"><div class="brand">{ICON}Ticket Doctor</div><div class="step">{s['step']}</div>
<h1>{s['title']}</h1><p>{s['body']}</p>{f'<div class="stats">{stats}</div>' if stats else ''}<div class="note">{s['note']}</div></div>
<div class="phone"><img src="screens/{s['img']}.png" alt=""></div></body></html>"""
    open(f"slide-{i}.html", "w").write(html)

# Slide 1: the hero, same design as the link-preview card at gallery size.
hero = open("../og-image.html").read()
hero = hero.replace("width: 1200px; height: 630px", "width: 1270px; height: 760px").replace("padding: 64px 72px", "padding: 80px 96px")
open("slide-1.html", "w").write(hero)

# Thumbnail: the icon on brand green.
open("thumbnail.html", "w").write(f"""<!doctype html><html><head><meta charset="utf-8"><style>
* {{ margin: 0; }} html, body {{ width: 240px; height: 240px; overflow: hidden; }}
body {{ background: radial-gradient(circle at 75% 20%, #17786f 0, #0f5c56 55%, #0a403c 100%); display: grid; place-items: center; }}
svg {{ width: 150px; height: 150px; }}</style></head><body>{ICON}</body></html>""")
