import { LogSender } from "./log.ts";
import { ResendSender } from "./resend.ts";

/** A plain-text email. */
export interface Email {
  from: string;
  to: string;
  replyTo: string;
  subject: string;
  text: string;
}

/** Delivers an Email, or throws. Error messages never contain secrets. */
export interface EmailSender {
  send(email: Email): Promise<void>;
}

/** Resend when its API key is set; otherwise (local dev and previews) the email is only logged. */
export function emailSenderFor(env: Env): EmailSender {
  return env.RESEND_API_KEY ? new ResendSender(env.RESEND_API_KEY) : new LogSender();
}
