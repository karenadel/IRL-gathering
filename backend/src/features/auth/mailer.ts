import { env } from "../../config/env";
import { AppError } from "../../shared/errors";

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
};

/**
 * Test-only outbox. The memory transport keeps delivered messages in-process
 * so automated tests can read the code without exposing it through the API or
 * server logs. Never used in production.
 */
export const outbox: MailMessage[] = [];

export async function sendMail(message: MailMessage): Promise<void> {
  if (env.mail.transport === "memory") {
    if (env.isProduction) {
      throw new AppError(503, "MAIL_UNAVAILABLE", "Email delivery is not configured");
    }

    outbox.push(message);
    if (outbox.length > 100) outbox.shift();
    return;
  }

  if (!env.mail.endpoint || !env.mail.apiKey) {
    throw new AppError(503, "MAIL_UNAVAILABLE", "Email delivery is not configured");
  }

  const response = await fetch(env.mail.endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.mail.apiKey}`,
    },
    body: JSON.stringify({
      from: env.mail.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
    }),
  });

  if (!response.ok) {
    throw new AppError(503, "MAIL_UNAVAILABLE", "Email delivery failed");
  }
}

export function verificationEmail(code: string): MailMessage["text"] {
  return [
    "Your IRL verification code is:",
    "",
    code,
    "",
    `It expires in ${env.otp.ttlMinutes} minutes. If you did not request it, ignore this message.`,
  ].join("\n");
}
