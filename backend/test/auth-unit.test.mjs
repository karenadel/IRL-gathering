import assert from "node:assert/strict";
import test from "node:test";
import "dotenv/config";

const {
  canonicalEmail,
  requireFacultyEmail,
  academicYearFrom,
  contactFrom,
  genderFrom,
  interestIdsFrom,
  passwordFrom,
} = await import("../dist/src/features/auth/validation.js");
const {
  parseCookies,
  randomToken,
  serializeSessionCookie,
  sha256Hex,
} = await import("../dist/src/features/auth/tokens.js");

test("student faculty domain is an exact, case-insensitive domain match", () => {
  const email = canonicalEmail("  Student@ENG-ST.CU.EDU.EG  ");
  assert.equal(email, "student@eng-st.cu.edu.eg");
  assert.doesNotThrow(() => requireFacultyEmail(email));
  for (const value of [
    "student@fake-eng-st.cu.edu.eg",
    "student@eng-st.cu.edu.eg.example",
    "student@sub.eng-st.cu.edu.eg",
    "student@example.test",
  ]) {
    assert.throws(() => requireFacultyEmail(value));
  }
});

test("password limits do not silently truncate multibyte input", () => {
  assert.equal(passwordFrom("twelvechars!"), "twelvechars!");
  assert.throws(() => passwordFrom("short"));
  assert.throws(() => passwordFrom("é".repeat(37)));
});

test("numeric year and interest IDs reject invalid input", () => {
  assert.equal(academicYearFrom(4), 4);
  assert.equal(academicYearFrom(5), 5);
  assert.throws(() => academicYearFrom(null));
  assert.throws(() => academicYearFrom(""));
  assert.throws(() => academicYearFrom(6));
  assert.throws(() => academicYearFrom("not-a-year"));
  assert.deepEqual(interestIdsFrom(["1", 2]), [1, 2]);
  assert.throws(() => interestIdsFrom(["1", 1]));
  assert.throws(() => interestIdsFrom([true]));
  assert.throws(() => interestIdsFrom(["0"]));
});

test("signup requires valid gender and contact values", () => {
  assert.equal(genderFrom("female"), "female");
  assert.equal(genderFrom("male"), "male");
  assert.throws(() => genderFrom(undefined));
  assert.throws(() => genderFrom("prefer_not_to_say"));
  assert.equal(contactFrom("+201000000099"), "+201000000099");
  assert.throws(() => contactFrom(""));
});

test("opaque tokens are hashed before storage and cookies are HttpOnly", () => {
  const token = randomToken();
  assert.notEqual(token, randomToken());
  assert.equal(sha256Hex(token).length, 64);
  const cookie = serializeSessionCookie("irlg_session", token, {
    maxAgeSeconds: 60,
    secure: true,
  });
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Secure/);
  assert.equal(parseCookies(cookie).irlg_session, token);
  assert.deepEqual(parseCookies("irlg_session=%ZZ"), {});
});

test("state-changing API calls from an untrusted browser origin are blocked before DB access", async () => {
  const { app } = await import("../dist/src/app.js");
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/auth/login`, {
      method: "POST",
      headers: {
        Origin: "https://attacker.example",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email: "attacker@example.test", password: "irrelevant" }),
    });
    assert.equal(response.status, 403);
    assert.equal((await response.json()).error.code, "ORIGIN_FORBIDDEN");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
