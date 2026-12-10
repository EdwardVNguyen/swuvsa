import { describe, expect, it } from "vitest";
import { validateContact } from "./contact.ts";

const valid = {
  first: "Angela",
  last: "Tran",
  email: "angela@example.com",
  subject: "Summer Summit",
  message: "When is the next Summer Summit?",
};

describe("validateContact", () => {
  it("asks for every field when the form is empty", () => {
    expect(validateContact({ first: "", last: "", email: "", subject: "", message: "" })).toEqual({
      ok: false,
      errors: {
        first: "Enter your first name.",
        last: "Enter your last name.",
        email: "Enter your email address.",
        subject: "Enter a subject.",
        message: "Enter your message.",
      },
    });
  });

  it("accepts a complete submission and trims it", () => {
    expect(validateContact({ ...valid, first: "  Angela ", message: "\nWhen is the next Summer Summit?  " })).toEqual({
      ok: true,
      value: valid,
    });
  });

  it("treats blank, missing and non-text fields as empty", () => {
    expect(validateContact({ ...valid, first: "   ", subject: 42, message: undefined })).toEqual({
      ok: false,
      errors: { first: "Enter your first name.", subject: "Enter a subject.", message: "Enter your message." },
    });
    expect(validateContact(null)).toEqual(validateContact({}));
    expect(validateContact("not an object")).toMatchObject({ ok: false, errors: { email: "Enter your email address." } });
  });

  it("asks for a well-formed email address", () => {
    for (const email of ["angela", "angela@example", "@example.com", "angela@ex ample.com", "an gela@example.com"]) {
      expect(validateContact({ ...valid, email })).toEqual({
        ok: false,
        errors: { email: "Enter an email address like name@example.com." },
      });
    }
  });

  it("caps each field's length", () => {
    const at = (n: number) => "a".repeat(n);
    const emailOf = (n: number) => `${at(n - "@example.com".length)}@example.com`;
    expect(
      validateContact({ first: at(100), last: at(100), email: emailOf(254), subject: at(200), message: at(5000) }),
    ).toMatchObject({ ok: true });
    expect(
      validateContact({ first: at(101), last: at(101), email: emailOf(255), subject: at(201), message: at(5001) }),
    ).toEqual({
      ok: false,
      errors: {
        first: "Enter a first name of 100 characters or fewer.",
        last: "Enter a last name of 100 characters or fewer.",
        email: "Enter an email address of 254 characters or fewer.",
        subject: "Enter a subject of 200 characters or fewer.",
        message: "Enter a message of 5,000 characters or fewer.",
      },
    });
  });

  it("counts length after trimming", () => {
    expect(validateContact({ ...valid, first: `  ${"a".repeat(100)}  ` })).toMatchObject({ ok: true });
  });
});
