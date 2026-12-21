import { env } from "../../config/env";
import { AppError } from "../../shared/errors";

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

type MailjetError = {
  ErrorIdentifier?: string;
  ErrorCode?: string;
  ErrorMessage?: string;
};

type MailjetResponse = MailjetError & {
  StatusCode?: number;
  Messages?: Array<{
    Status?: string;
    Errors?: MailjetError[];
  }>;
};

function normalizeMailjetCredential(value: string): string {
  const trimmed = value.trim();
  // Vercel keeps pasted quotes literally, unlike dotenv's local parser.
  return /^("[a-f\d]{32}"|'[a-f\d]{32}')$/i.test(trimmed)
    ? trimmed.slice(1, -1)
    : trimmed;
}

function credentialShape(value: string, normalized: string) {
  return {
    length: normalized.length,
    isHex32: /^[a-f\d]{32}$/i.test(normalized),
    normalized: value !== normalized,
  };
}

function safeProviderError(error?: MailjetError | null) {
  if (!error) return null;
  // Do not log arbitrary provider messages: they may contain recipient data.
  return {
    identifier: error.ErrorIdentifier,
    code: error.ErrorCode,
  };
}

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

  // Brevo delivers the same transactional message; OTP generation and verification are unchanged.
  if (env.mail.transport === "brevo") {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": env.mail.brevoApiKey,
      },
      body: JSON.stringify({
        sender: { email: env.mail.from.trim(), name: "IRL Gathering" },
        to: [{ email: message.to }],
        subject: message.subject,
        textContent: message.text,
        ...(message.html ? { htmlContent: message.html } : {}),
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      console.error("Brevo rejected email delivery", { httpStatus: response.status });
      throw new AppError(503, "MAIL_UNAVAILABLE", "Email delivery failed");
    }
    return;
  }

  const apiKey = normalizeMailjetCredential(env.mail.mailjetApiKey);
  const secretKey = normalizeMailjetCredential(env.mail.mailjetSecretKey);
  const credentials = Buffer.from(`${apiKey}:${secretKey}`).toString("base64");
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
    // A read-only probe distinguishes rejected runtime credentials from Send API-only failures.
    let authCheckStatus: number | "unreachable" | undefined;
    if (response.status === 401) {
      try {
        const authCheck = await fetch("https://api.mailjet.com/v3/REST/sender?Limit=1", {
          headers: { Authorization: `Basic ${credentials}` },
          signal: AbortSignal.timeout(3000),
        });
        authCheckStatus = authCheck.status;
        await authCheck.body?.cancel();
      } catch {
        authCheckStatus = "unreachable";
      }
    }

    // Diagnostic metadata only; never log actual credentials, OTPs, or email content.
    console.error("Mailjet rejected email delivery", {
      httpStatus: response.status,
      mailjetStatus: messageResult?.Status ?? "missing",
      providerError: safeProviderError(result),
      providerStatusCode: result?.StatusCode,
      errors: messageResult?.Errors?.map(safeProviderError) ?? [],
      authCheckStatus,
      apiKeyShape: credentialShape(env.mail.mailjetApiKey, apiKey),
      secretKeyShape: credentialShape(env.mail.mailjetSecretKey, secretKey),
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
