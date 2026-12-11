import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { email, socialLinks } from "../src/lib/site.ts";
import { organizationJsonLd, serializeJsonLd } from "../src/components/seo/organization.ts";

const data = organizationJsonLd({
  site: "https://example.org",
  logo: "https://example.org/logo.png",
});

describe("organizationJsonLd", () => {
  it("is an NGO named after the union, with the acronym as alternateName", () => {
    expect(data["@context"]).toBe("https://schema.org");
    expect(data["@type"]).toBe("NGO");
    expect(data.name).toBe("Southwest Union of Vietnamese Student Associations");
    expect(data.alternateName).toBe("SWUVSA");
  });

  it("takes url, logo and email from the site settings", () => {
    expect(data.url).toBe("https://example.org/");
    expect(data.logo).toBe("https://example.org/logo.png");
    expect(data.email).toBe(email);
  });

  it("lists exactly the four social URLs in sameAs", () => {
    expect(data.sameAs).toEqual(socialLinks.map((link) => link.href));
    expect(data.sameAs).toHaveLength(4);
  });
});

describe("serializeJsonLd", () => {
  it("round-trips as JSON and cannot close the script tag", () => {
    const json = serializeJsonLd({ name: "</script><b>" });
    expect(json).not.toContain("<");
    expect(JSON.parse(json)).toEqual({ name: "</script><b>" });
  });
});

describe("robots.txt", () => {
  it("allows everything and points at the sitemap on the configured site", async () => {
    const { default: config } = await import("../astro.config.mjs");
    const robots = readFileSync("public/robots.txt", "utf8");
    expect(robots).toMatch(/^User-agent: \*$/m);
    expect(robots).not.toMatch(/^Disallow: \//m);
    expect(robots).toContain(`Sitemap: ${new URL("/sitemap-index.xml", config.site).href}`);
  });
});
