// The contact form's contract, shared by the Contact page (client-side check) and the Worker's
// POST /api/contact (server-side check). Rules and messages from Contact.dc.html.

export const CONTACT_FIELDS = ["first", "last", "email", "subject", "message"] as const;

export type ContactField = (typeof CONTACT_FIELDS)[number];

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

const TOO_LONG: Record<ContactField, string> = {
  first: "Enter a first name of 100 characters or fewer.",
  last: "Enter a last name of 100 characters or fewer.",
  email: "Enter an email address of 254 characters or fewer.",
  subject: "Enter a subject of 200 characters or fewer.",
  message: "Enter a message of 5,000 characters or fewer.",
};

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
    else if (field === "email" && !EMAIL.test(value.email)) errors.email = "Enter an email address like name@example.com.";
    else if (value[field].length > CONTACT_MAX_LENGTH[field]) errors[field] = TOO_LONG[field];
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}
