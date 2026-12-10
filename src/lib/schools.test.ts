import { describe, expect, it } from "vitest";
import partnerSchools from "../content/partner-schools.json" with { type: "json" };
import { schoolSummary, vsaTitle } from "./schools.ts";

describe("schoolSummary", () => {
  it("describes the six Partner Schools by state, most first", () => {
    expect(schoolSummary(partnerSchools)).toBe(
      "SWUVSA is made up of six partner schools: two from Arizona, two from Nevada, one from Colorado, and one from Utah.",
    );
  });

  it("uses no list comma for one or two states", () => {
    expect(schoolSummary([{ city: "Salt Lake City, Utah" }])).toBe(
      "SWUVSA is made up of one partner school: one from Utah.",
    );
    expect(schoolSummary([{ city: "Salt Lake City, Utah" }, { city: "Tempe, Arizona" }])).toBe(
      "SWUVSA is made up of two partner schools: one from Arizona and one from Utah.",
    );
  });
});

describe("vsaTitle", () => {
  it("names each Student Association after its Partner School", () => {
    expect(Object.fromEntries(partnerSchools.map((school) => [school.name, vsaTitle(school)]))).toEqual({
      "Arizona State University": "VSA at Arizona State University",
      "University of Arizona": "VSA at the University of Arizona",
      "University of Colorado Denver": "VSA at the University of Colorado Denver",
      "University of Nevada, Las Vegas": "VSA at the University of Nevada, Las Vegas",
      "University of Nevada, Reno": "VSA at the University of Nevada, Reno",
      "University of Utah": "VASA at the University of Utah",
    });
  });
});
