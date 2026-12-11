import type { Email, EmailSender } from "./index.ts";

/** Writes the email to the Worker log instead of sending it: used when no Resend key is set. */
export class LogSender implements EmailSender {
  async send(email: Email): Promise<void> {
    console.log(
      `Email not sent (no RESEND_API_KEY)\nFrom: ${email.from}\nTo: ${email.to}\nReply-To: ${email.replyTo}\nSubject: ${email.subject}\n\n${email.text}`,
    );
  }
}
