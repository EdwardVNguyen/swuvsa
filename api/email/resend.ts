import type { Email, EmailSender } from "./index.ts";

const ENDPOINT = "https://api.resend.com/emails";

/** Sends through Resend's REST API (https://resend.com/docs/api-reference/emails/send-email). */
export class ResendSender implements EmailSender {
  readonly #apiKey: string;

  constructor(apiKey: string) {
    this.#apiKey = apiKey;
  }

  async send(email: Email): Promise<void> {
    const response = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.#apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: email.from,
        to: [email.to],
        reply_to: email.replyTo,
        subject: email.subject,
        text: email.text,
      }),
    });
    // Resend's error body can quote the request, so report only the status.
    if (!response.ok) throw new Error(`Resend answered ${response.status}`);
  }
}
