/**
 * The path a page is served at, from its build-time `Astro.url.pathname`. With
 * `build.format: "file"` pages build to `/events.html` and `/index.html` but are served at
 * `/events` and `/`. BaseLayout's canonical URL and the Header's `aria-current` both use
 * this, so they always agree.
 */
export function pagePath(pathname: string): string {
  return pathname.replace(/(\/index)?\.html$/, "") || "/";
}
