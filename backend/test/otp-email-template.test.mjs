import assert from "node:assert/strict";
import test from "node:test";
import "dotenv/config";
import { renderOtpEmail } from "../dist/src/features/auth/otp-email.template.js";
import { sendMail, verificationEmail } from "../dist/src/features/auth/mailer.js";
import { env } from "../dist/src/config/env.js";

test("verification email shows the exact code and configured expiry without external assets", () => {
  const html = renderOtpEmail({ code: "004281", expiresInMinutes: 7, purpose: "verification" });
  assert.match(html, /004281/);
  assert.match(html, /7 minutes/);
  assert.match(html, /VERIFY YOUR EMAIL/);
  assert.match(html, /viewport/);
  assert.doesNotMatch(html, /<script|<img|https?:\/\//i);
  assert.match(verificationEmail("004281"), /004281/);
});

test("reset emails use distinct copy and escape HTML values", () => {
  const html = renderOtpEmail({ code: '<img src=x onerror="x">', expiresInMinutes: 1, purpose: "password-reset" });
  assert.match(html, /RESET YOUR PASSWORD/);
  assert.match(html, /1 minute<\/strong>/);
  assert.match(html, /&lt;img/);
  assert.doesNotMatch(html, /<img/);
});

test("Mailjet receives HTML and the existing plain-text fallback together", async () => {
  const originalFetch = globalThis.fetch;
  const originalTransport = env.mail.transport;
  let sent;
  globalThis.fetch = async (_url, options) => {
    sent = JSON.parse(options.body).Messages[0];
    return { ok: true, json: async () => ({ Messages: [{ Status: "success" }] }) };
  };
  env.mail.transport = "mailjet";
  try {
    await sendMail({ to: "preview@example.test", subject: "Verification", text: "Code: 004281", html: "<p>004281</p>" });
    assert.equal(sent.HTMLPart, "<p>004281</p>");
    assert.equal(sent.TextPart, "Code: 004281");
    await sendMail({ to: "preview@example.test", subject: "Existing email", text: "Plain text remains supported" });
    assert.equal("HTMLPart" in sent, false);
  } finally {
    globalThis.fetch = originalFetch;
    env.mail.transport = originalTransport;
  }
});
