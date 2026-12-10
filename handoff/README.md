# SWUVSA website: design hand-off

Everything a coding agent needs to build the Southwest Union of Vietnamese Student Associations (SWUVSA) website.

## Start here

1. Read **`SPEC.md`** from the top. Section 00 ("Build brief for agents") says what to build, which source wins when they disagree, the stack, the units rule, semantic HTML and what "done" means. `SPEC.html` is the same document with its original styling (open it in a browser to see the palette swatches and type samples).
2. Match the screenshots in **`design/reference/`**: they are the visual source of truth (every page at 1366 px and 390 px, a 1920 px wide-screen view, and the key interaction states). `design/reference/README.md` lists each one and what screenshots cannot show.
3. Use the source files in **`design/`** for behavior and exact values: copy, sizes, timings, links and data lists.
4. Use the images in **`assets/`**; `assets/README.md` says where each one goes and its alt text.

## What's in this folder

| Path | What it is |
|---|---|
| `SPEC.md` / `SPEC.html` | The build spec (same content, two formats). |
| `design/reference/*.png` | Screenshots of the approved design: the visual source of truth. |
| `design/*.dc.html` | The approved design: one desktop (1366 px) and one mobile (390 px) file per page. |
| `assets/` | Every image the design uses, final crops, grouped by page. |

## Pages

| Route | Desktop design | Mobile design |
|---|---|---|
| `/` (About is the `#about` section) | `design/Homepage.dc.html` | `design/Homepage-Mobile.dc.html` |
| `/partner-schools` | `design/PartnerSchools.dc.html` | `design/PartnerSchools-Mobile.dc.html` |
| `/events` | `design/Events.dc.html` | `design/Events-Mobile.dc.html` |
| `/executive-board` | `design/ExecutiveBoard.dc.html` | `design/ExecutiveBoard-Mobile.dc.html` |
| `/cpp` | `design/CPP.dc.html` | `design/CPP-Mobile.dc.html` |
| `/contact` | `design/Contact.dc.html` | `design/Contact-Mobile.dc.html` |

The Constitution is an external Google Doc link, not a page.

## About the design files

The `design/` files were made in a mockup tool and are **reference, not production code**. They hold the exact copy, colors, sizes, timings, links and data lists, but use the tool's own syntax (`<x-dc>`, `<sc-for>`, `<sc-if>`, `{{ holes }}`, `class Component extends DCLogic`) and will not run on their own in a browser. Rebuild each page as Astro components following SPEC.md section 00, point 3 ("Translate mockup code, do not copy it"). Images in them already point at `../assets/`.

## Ground rules (details in SPEC.md)

- **Stack:** Astro (static) plus one Cloudflare Worker in TypeScript for `/api/instagram` and `/api/contact`. Everything stays on Cloudflare's free plan; the domain is the only paid item.
- **Fonts:** Playfair Display for headings, nav and footer; Montserrat for everything else (Google Fonts).
- **Units:** rem for type and spacing so the reader's font size setting is respected; px only for hairlines, outlines, shadows and frame widths.
- **Wide screens:** backgrounds run to the window edge, content stays centered at 1366 px.
- **Semantic HTML and accessibility:** see section 00, points 6 and 7.
- **Instagram feed:** build against 9 sample posts first; connecting the real account is a later, one-time setup (SPEC.md, "Open items and integrations").
