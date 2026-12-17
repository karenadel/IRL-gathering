import { env } from "../../config/env";
import { AppError } from "../../shared/errors";

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

type MailjetResponse = {
  Messages?: Array<{
    Status?: string;
    Errors?: Array<{
      ErrorIdentifier?: string;
      ErrorCode?: string;
      ErrorMessage?: string;
    }>;
  }>;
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
    if (!env.isProduction) {
      console.log(
        `[LOCAL EMAIL CODE] To: ${message.to}\n${message.text}`,
      );
    }
    return;
  }

  const credentials = Buffer.from(
    `${env.mail.mailjetApiKey}:${env.mail.mailjetSecretKey}`,
  ).toString("base64");
  const response = await fetch("https://api.mailjet.com/v3.1/send", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${credentials}`,
    },
    body: JSON.stringify({
      Messages: [
        {
          From: { Email: env.mail.from, Name: "IRL Gathering" },
          To: [{ Email: message.to }],
          Subject: message.subject,
          TextPart: message.text,
          ...(message.html ? { HTMLPart: message.html } : {}),
        },
      ],
    }),
  });

  const result = (await response.json().catch(() => null)) as MailjetResponse | null;
  const messageResult = result?.Messages?.[0];

  if (!response.ok || messageResult?.Status !== "success") {
    // Keep provider details in server logs; the API returns only a safe error.
    console.error("Mailjet rejected email delivery", {
      httpStatus: response.status,
      mailjetStatus: messageResult?.Status ?? "missing",
      errors: messageResult?.Errors ?? [],
    });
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

export function passwordResetEmail(code: string): MailMessage["text"] {
  return [
    "Your IRL password reset code is:",
    "",
    code,
    "",
    `It expires in ${env.otp.ttlMinutes} minutes. If you did not request it, ignore this message.`,
  ].join("\n");
}
