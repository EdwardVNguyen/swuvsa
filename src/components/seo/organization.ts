// The NGO JSON-LD block for the homepage (https://schema.org/NGO). Everything comes from
// src/lib/site.ts and the site URL, so the footer and the structured data never disagree.
import { email, socialLinks } from "../../lib/site.ts";

export interface OrganizationInput {
  /** The site URL (`Astro.site`), the organization's `url`. */
  site: string;
  /** Absolute URL of the logo image. */
  logo: string;
}

export function organizationJsonLd({ site, logo }: OrganizationInput) {
  return {
    "@context": "https://schema.org",
    "@type": "NGO",
    name: "Southwest Union of Vietnamese Student Associations",
    alternateName: "SWUVSA",
    url: new URL("/", site).href,
    logo,
    email,
    sameAs: socialLinks.map((link) => link.href),
  };
}

/** Serialized for a `<script type="application/ld+json">`; `<` is escaped so no value can close the tag. */
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
