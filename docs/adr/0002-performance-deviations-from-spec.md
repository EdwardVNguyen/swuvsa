# Performance deviations from SPEC.md

Two places deliberately differ from `handoff/SPEC.md` to protect mobile load performance. Do not "fix" them back to the spec.

1. **Fonts are self-hosted, not loaded from the Google Fonts CDN.** Playfair Display and Montserrat are the same Google Fonts families, downloaded at build time through Astro's `fonts` config, trimmed to the latin and vietnamese subsets and the weights we use, and preloaded with size-matched fallbacks. This removes a third-party connection from every page and avoids layout shift when the font swaps in.
2. **The homepage hero shows the poster first and injects the YouTube iframe after load.** `hero-poster.jpg` is rendered as a high-priority responsive image and is the page's LCP element; the autoplaying, muted `youtube-nocookie` iframe from the spec replaces it once the page has loaded and the browser is idle. Under `prefers-reduced-motion` or `Save-Data` the poster stays, with a play button. Rendering the iframe directly would make roughly 1 MB of third-party script the LCP on phones.

## Consequences

- CI's quality gates cover only first-party code around the hero embed: Lighthouse runs block `youtube-nocookie.com`, so the 30 KB script budget measures our own scripts; axe skips the YouTube iframe; and the "no Google Fonts" check ignores requests made by the YouTube frame. Real visitors still download about 1 MB of YouTube script, after LCP. Owner decision: https://github.com/EdwardVNguyen/swuvsa/issues/6#issuecomment-7606673296
