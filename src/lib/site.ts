// Site-wide links and settings, from the header and footer of every handoff/design/*.dc.html file
// and SPEC §04/§05. Pages and the shared Header and Footer render these; change them here.

export const email = "eboard@swuvsa.org";

/** The constitution is a Google Doc, not a page. */
export const constitutionUrl =
  "https://docs.google.com/document/d/161rxxLj5513rF7U3Jo0xS7XygnofwD1KWAtKaIt1z3k/edit?usp=sharing";

/** The homepage hero video, "Introduction to SWUVSA". */
export const heroYouTubeId = "yRx52_8LGHI";

/** The CPP page's beneficiary button. Update the year and link each year. */
export const cppBeneficiary = {
  /** The button reads "<yearLabel> Beneficiary". */
  yearLabel: "2025–2026",
  /** Named in the button's accessible name. */
  name: "VNAH",
  url: "https://www.vnah-hev.org/",
} as const;

/** A link to a page of this site. */
export interface PageLink {
  label: string;
  href: string;
}

/** A link that opens another site in a new tab; `ariaLabel` says so. */
export interface ExternalLink extends PageLink {
  external: true;
  ariaLabel: string;
}

export type SiteLink = PageLink | ExternalLink;

export const isExternal = (link: SiteLink): link is ExternalLink => "external" in link;

/** The homepage's "Xin Chào. Hello." section. */
const aboutHref = "/#about";

const about: PageLink = { label: "About", href: aboutHref };
const eventsPage: PageLink = { label: "Events", href: "/events" };
const contact: PageLink = { label: "Contact", href: "/contact" };

/** The Resources menu in the header, and the footer's Resources column. */
export const resourceLinks: readonly SiteLink[] = [
  { label: "Partner Schools", href: "/partner-schools" },
  {
    label: "Constitution",
    href: constitutionUrl,
    external: true,
    ariaLabel: "Constitution (opens Google Doc in a new tab)",
  },
  { label: "Executive Board", href: "/executive-board" },
  { label: "CPP", href: "/cpp" },
];

export interface NavMenu {
  label: string;
  items: readonly SiteLink[];
}

/** The header's main nav, in order. */
export const mainNav: readonly (PageLink | NavMenu)[] = [
  about,
  eventsPage,
  { label: "Resources", items: resourceLinks },
  contact,
];

export interface FooterColumn {
  heading: string;
  /** The column's `<nav>` label. */
  navLabel: string;
  links: readonly SiteLink[];
}

/** The footer's two link columns, in order. */
export const footerColumns: readonly FooterColumn[] = [
  { heading: "What We Do", navLabel: "What we do", links: [{ label: "About Us", href: aboutHref }, eventsPage] },
  { heading: "Resources", navLabel: "Resources", links: resourceLinks },
];

export type SocialNetwork = "facebook" | "instagram" | "discord" | "youtube";

export interface SocialLink {
  network: SocialNetwork;
  href: string;
  ariaLabel: string;
}

/** The footer's "Stay Connected!" icons, in order. SWUVSA has no X or LinkedIn. */
export const socialLinks: readonly SocialLink[] = [
  {
    network: "facebook",
    href: "https://www.facebook.com/swuvsa",
    ariaLabel: "SWUVSA on Facebook (opens in a new tab)",
  },
  {
    network: "instagram",
    href: "https://www.instagram.com/swuvsa/",
    ariaLabel: "SWUVSA on Instagram (opens in a new tab)",
  },
  {
    network: "discord",
    href: "https://discord.com/invite/z7ECmfmKhc",
    ariaLabel: "SWUVSA on Discord (opens in a new tab)",
  },
  {
    network: "youtube",
    href: "https://www.youtube.com/@SWUVSA",
    ariaLabel: "SWUVSA on YouTube (opens in a new tab)",
  },
];
