// Text derived from the Partner Schools collection, ported from PartnerSchools.dc.html
// (`schoolSummary()` and the card title logic) so it stays right when schools are added.

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];

const inWords = (n: number): string => NUMBER_WORDS[n] ?? String(n);

/** The state of a "City, State" string: everything after the last comma. */
const stateOf = (city: string): string => city.split(",").pop()!.trim();

/**
 * The sentence above the Partner Schools grid, e.g. "SWUVSA is made up of six partner schools:
 * two from Arizona, …, and one from Utah." States with more schools come first, ties alphabetical.
 */
export function schoolSummary(schools: readonly { city: string }[]): string {
  const counts = new Map<string, number>();
  for (const { city } of schools) {
    const state = stateOf(city);
    counts.set(state, (counts.get(state) ?? 0) + 1);
  }
  const parts = [...counts]
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([state, n]) => `${inWords(n)} from ${state}`);
  const joined =
    parts.length < 2
      ? parts.join("")
      : `${parts.slice(0, -1).join(", ")}${parts.length > 2 ? "," : ""} and ${parts.at(-1)}`;
  const noun = schools.length === 1 ? "partner school" : "partner schools";
  return `SWUVSA is made up of ${inWords(schools.length)} ${noun}: ${joined}.`;
}

/**
 * The card title naming a Partner School's Student Association: "<org> at <name>", where org
 * defaults to "VSA" (Utah's is "VASA") and "the" goes before names starting with "University of".
 */
export function vsaTitle(school: { name: string; org?: string }): string {
  const article = /^University of /.test(school.name) ? "the " : "";
  return `${school.org ?? "VSA"} at ${article}${school.name}`;
}
