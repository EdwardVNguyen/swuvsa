import { defineCollection } from "astro:content";
import { file } from "astro/loaders";
import { z } from "astro/zod";

// Copy and data moved verbatim out of handoff/design/*.dc.html (SPEC §00.4).
// Each collection is one JSON file in src/content/; image paths are relative to that file.
// Entries carry `order` because a collection's entry order is not guaranteed: sort by it.

const order = z.number().int().positive();

/** Partner Schools: the `SCHOOLS` list in PartnerSchools.dc.html. */
const partnerSchools = defineCollection({
  loader: file("src/content/partner-schools.json"),
  schema: ({ image }) =>
    z.object({
      order,
      name: z.string(),
      /** The Student Association's own short name, e.g. "ASU VSA". */
      vsa: z.string(),
      /** What the Student Association calls itself in "<org> at …"; "VSA" when left out. */
      org: z.string().optional(),
      /** "City, State": the state after the last comma feeds the summary sentence. */
      city: z.string().regex(/,\s*\S/, "city must be \"City, State\""),
      url: z.url(),
      logo: image(),
      /** Initials shown in place of the logo. */
      mono: z.string(),
      /** Kept for a possible future map; not shown. */
      lat: z.number(),
      lon: z.number(),
    }),
});

/** Events and their Editions: the `EVENTS` list in Events.dc.html. */
const events = defineCollection({
  loader: file("src/content/events.json"),
  schema: ({ image }) =>
    z.object({
      order,
      title: z.string(),
      description: z.string(),
      /** Newest first. */
      editions: z
        .array(
          z.object({
            year: z.number().int(),
            theme: z.string().optional(),
            image: image(),
            imageAlt: z.string(),
            /** Recap video URL. */
            video: z.url().optional(),
          }),
        )
        .nonempty()
        .refine((list) => list.every((e, i) => i === 0 || list[i - 1]!.year > e.year), {
          message: "editions must be listed newest first, one per year",
        }),
    }),
});

/** Executive board members: the `M` list in ExecutiveBoard.dc.html. */
const boardMembers = defineCollection({
  loader: file("src/content/board-members.json"),
  schema: ({ image }) =>
    z.object({
      order,
      name: z.string(),
      pronouns: z.string().optional(),
      role: z.string(),
      photo: image(),
      photoAlt: z.string(),
      /** One string per paragraph. */
      bio: z.array(z.string()).nonempty(),
    }),
});

/** Homepage accordion rows (Mission, Our Members, Vision) in Homepage.dc.html. */
const homeAccordion = defineCollection({
  loader: file("src/content/home-accordion.json"),
  schema: z.object({
    order,
    title: z.string(),
    body: z.string(),
  }),
});

/** Homepage stats ("4 STATES", …) in Homepage.dc.html. */
const homeStats = defineCollection({
  loader: file("src/content/home-stats.json"),
  schema: z.object({
    order,
    value: z.number().int().nonnegative(),
    label: z.string(),
  }),
});

export const collections = { partnerSchools, events, boardMembers, homeAccordion, homeStats };
