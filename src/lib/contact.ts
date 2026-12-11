// The contact form's contract, shared by the Contact page (client-side check) and the Worker's
// POST /api/contact (server-side check). Rules and messages from Contact.dc.html.

export const CONTACT_FIELDS = ["first", "last", "email", "subject", "message"] as const;

export type ContactField = (typeof CONTACT_FIELDS)[number];

/**
 * Extra keys the Contact page sends alongside the fields. The honeypot is a visually hidden text
 * field people leave empty (bots fill it); the token is the Turnstile widget's response, under the
 * name Turnstile gives its own hidden input.
 */
export const CONTACT_HONEYPOT = "website";
export const CONTACT_TURNSTILE_TOKEN = "cf-turnstile-response";

/** The JSON body of POST /api/contact. */
export type ContactRequest = Record<ContactField, string>;

/** One message per invalid field, in the words shown under that field. */
export type ContactErrors = Partial<Record<ContactField, string>>;

/** The JSON body /api/contact answers with. */
export type ContactResponse = { ok: true } | { ok: false; errors: ContactErrors } | { ok: false; error: string };

export type ContactValidation = { ok: true; value: ContactRequest } | { ok: false; errors: ContactErrors };

const REQUIRED: Record<ContactField, string> = {
  first: "Enter your first name.",
  last: "Enter your last name.",
  email: "Enter your email address.",
  subject: "Enter a subject.",
  message: "Enter your message.",
};

/** Longest accepted value per field, in UTF-16 code units like the HTML `maxlength` attribute. */
export const CONTACT_MAX_LENGTH: Record<ContactField, number> = {
  first: 100,
  last: 100,
  email: 254,
  subject: 200,
  message: 5000,
};

/** How each field is named in its "too long" message. */
const FIELD_NOUN: Record<ContactField, string> = {
  first: "a first name",
  last: "a last name",
  email: "an email address",
  subject: "a subject",
  message: "a message",
};

const tooLong = (field: ContactField): string =>
  `Enter ${FIELD_NOUN[field]} of ${CONTACT_MAX_LENGTH[field].toLocaleString("en-US")} characters or fewer.`;

const MALFORMED_EMAIL = "Enter an email address like name@example.com.";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Checks a contact form submission. Accepts anything (parsed JSON or form values): missing or
 * non-string fields count as empty. Values are trimmed; on success the trimmed values are returned.
 */
export function validateContact(input: unknown): ContactValidation {
  const raw = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const value = Object.fromEntries(
    CONTACT_FIELDS.map((field) => {
      const v = raw[field];
      return [field, typeof v === "string" ? v.trim() : ""];
    }),
  ) as ContactRequest;

  const errors: ContactErrors = {};
  for (const field of CONTACT_FIELDS) {
    if (!value[field]) errors[field] = REQUIRED[field];
    else if (field === "email" && !EMAIL.test(value.email)) errors.email = MALFORMED_EMAIL;
    else if (value[field].length > CONTACT_MAX_LENGTH[field]) errors[field] = tooLong(field);
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}
