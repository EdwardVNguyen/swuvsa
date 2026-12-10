# Reference screenshots

The visual source of truth for the build. Files are named `<Page>-<width>[-<state>].png`, where `<Page>` matches the design file name (`Homepage`, `PartnerSchools`, `Events`, `ExecutiveBoard`, `CPP`, `Contact`), so issues and reviews can refer to them by name. Exported from the approved design in its own viewer, at 1× (1 image pixel = 1 CSS pixel), so sizes can be measured directly. Pages are full-page captures at the page's design width; `Homepage-1366-resources-menu.png` and `Homepage-390-mobile-menu.png` show only the top of the page.

| File | Size (px) | What it shows |
|---|---|---|
| `Homepage-1366.png` | 1366 × 4562 | Homepage, desktop. Statement typed out in full, stats counted up to 4 / 6 / 1. |
| `Homepage-390.png` | 390 × 3403 | Homepage, mobile. Same final animation state. |
| `PartnerSchools-1366.png` | 1366 × 2185 | Partner Schools, desktop. |
| `PartnerSchools-390.png` | 390 × 2118 | Partner Schools, mobile. |
| `Events-1366.png` | 1366 × 3088 | Events, desktop. Carousels at their first card. |
| `Events-390.png` | 390 × 2472 | Events, mobile. |
| `ExecutiveBoard-1366.png` | 1366 × 4227 | Executive Board, desktop. |
| `ExecutiveBoard-390.png` | 390 × 5609 | Executive Board, mobile. |
| `CPP-1366.png` | 1366 × 1343 | CPP, desktop. |
| `CPP-390.png` | 390 × 1408 | CPP, mobile. |
| `Contact-1366.png` | 1366 × 1578 | Contact Us, desktop, empty form. |
| `Contact-390.png` | 390 × 1700 | Contact Us, mobile, empty form. |
| `Homepage-1366-mission-open.png` | 1366 × 4737 | Homepage, desktop, Mission accordion row open (X icon, panel text). |
| `Homepage-1366-resources-menu.png` | 1366 × 620 | Desktop header with the Resources menu open (top of page only). Same on every page apart from the current-page marker. |
| `Homepage-390-mission-open.png` | 390 × 3637 | Homepage, mobile, Mission accordion row open. |
| `Homepage-390-mobile-menu.png` | 390 × 760 | Mobile menu open with Resources collapsed (top of page only). Same on every page apart from the current-page marker. |
| `Contact-1366-errors.png` | 1366 × 1694 | Contact Us, desktop, after Submit with every field empty: error borders and messages; focus is on First name. |
| `Contact-1366-success.png` | 1366 × 1125 | Contact Us, desktop, after a valid submit: the "Message sent" panel. |
| `Contact-390-errors.png` | 390 × 1845 | Contact Us, mobile, error state. |
| `Homepage-1920.png` | 1920 × 4874 | Homepage at a 1920 px window: backgrounds, hero and rules run edge to edge, content stays centered at 1366 px. |

## Things these images do not show

- **Timeline dot on the homepage.** It travels down the vertical line as the page scrolls and fades in and out near each end, so it is not visible in these full-page captures. Its motion is specified in SPEC.md (Motion) and in `../Homepage.dc.html`.
- **Animations in progress.** The statement typing, the blinking caret and the stats count-up are shown finished. Timings are in SPEC.md.
- **Instagram cards.** "Recent Campaigns" shows grey placeholder cards ("Instagram post 1 (latest)" and so on); the real build fills them with the 9 newest posts.
- **Hover and focus glows.** Described in SPEC.md (Components).
- **The video.** The hero shows its poster frame and play button; the real build autoplays the muted YouTube embed described in SPEC.md.
- **Scrollbars.** Hidden in these captures; the carousels scroll horizontally.
